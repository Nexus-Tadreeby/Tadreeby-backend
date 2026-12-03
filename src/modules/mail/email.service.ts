import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

// WHY kept defensive: if nodemailer is missing or fails to load, the API must still
// boot. A mailer is never a reason to refuse every HTTP request.
let nodemailer: any;
try {
    nodemailer = require('nodemailer');
} catch {
    nodemailer = null;
}

/**
 * WHY a result object instead of throwing:
 * callers used to do `void this.emailService.sendMail(...)`, so a rejected promise
 * became an unhandled rejection, and Node 24 exits the process on those. One bad
 * SMTP connection crashed the container mid-registration. sendMail() never rejects;
 * the caller inspects `ok`.
 */
export interface SendMailResult {
    ok: boolean;
    messageId?: string;
    error?: string;
}

/**
 * WHY a provider switch instead of a hard swap:
 * this project has now tried Gmail SMTP (works, but Render Free blocks port 587) and
 * Brevo (port 2525 works, but a @gmail.com From fails SPF and Gmail drops the mail).
 * Both implementations stay behind the same sendMail() signature, so switching is an
 * environment change — not a refactor — and the five call sites never move again.
 *
 *   agentmail -> HTTPS 443 REST API. Survives any egress firewall that allows the web,
 *                and the From address is the AgentMail inbox, so SPF/DKIM/DMARC align
 *                without owning a domain.
 *   smtp      -> Nodemailer. Needs an SMTP port the host does not block.
 */
type MailProvider = 'agentmail' | 'smtp';

/**
 * WHY a whitelist: the old code used `Number(process.env.SMTP_PORT) || 587`, so a
 * missing env var silently fell back to 587 — exactly the port Render Free blocks —
 * and looked identical to a wrong password. Missing config is now a named error.
 */
const REQUIRED_SMTP_VARS = [
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_USER',
    'SMTP_PASS',
    'SMTP_FROM',
] as const;

@Injectable()
export class EmailService implements OnModuleInit {
    private readonly logger = new Logger(EmailService.name);

    private provider: MailProvider | null = null;
    /** Why email is disabled, if it is. Surfaced in logs and in sendMail results. */
    private configError: string | null = null;

    // --- SMTP (Nodemailer) ---
    private transporter: any = null;

    // --- AgentMail (HTTPS) ---
    private agentmailBaseUrl =
        process.env.AGENTMAIL_BASE_URL || 'https://api.agentmail.to';
    private agentmailApiKey: string | null = null;
    private agentmailInboxId: string | null = null;

    /** WHY a timeout: without one a blackholed host hangs the request until the
     *  platform proxy returns an opaque 502 instead of failing in 10s. */
    private readonly timeoutMs = Number(process.env.MAIL_TIMEOUT_MS) || 10_000;

    constructor() {
        this.resolveProvider();
    }

    private resolveProvider(): void {
        const requested = (process.env.MAIL_PROVIDER || '').trim().toLowerCase();

        const hasAgentMail = Boolean(
            process.env.AGENTMAIL_API_KEY && process.env.AGENTMAIL_INBOX_ID,
        );
        const missingSmtp = REQUIRED_SMTP_VARS.filter((key) => !process.env[key]);
        const hasSmtp = missingSmtp.length === 0;

        // Explicit MAIL_PROVIDER wins; otherwise infer from whatever is configured.
        const chosen: MailProvider | null =
            requested === 'agentmail'
                ? 'agentmail'
                : requested === 'smtp'
                    ? 'smtp'
                    : hasAgentMail
                        ? 'agentmail'
                        : hasSmtp
                            ? 'smtp'
                            : null;

        if (!chosen) {
            this.configError = `No mail provider configured. Set AGENTMAIL_API_KEY + AGENTMAIL_INBOX_ID, or all of: ${REQUIRED_SMTP_VARS.join(', ')}`;
            this.logger.error(`${this.configError}. Email sending is DISABLED.`);
            return;
        }

        if (chosen === 'agentmail') {
            if (!hasAgentMail) {
                this.configError =
                    'MAIL_PROVIDER=agentmail but AGENTMAIL_API_KEY and/or AGENTMAIL_INBOX_ID are missing';
                this.logger.error(`${this.configError}. Email sending is DISABLED.`);
                return;
            }
            this.initAgentMail();
            return;
        }

        if (!hasSmtp) {
            this.configError = `MAIL_PROVIDER=smtp but missing: ${missingSmtp.join(', ')}`;
            this.logger.error(`${this.configError}. Email sending is DISABLED.`);
            return;
        }
        this.initSmtp();
    }

    // ------------------------------------------------------------------ AgentMail

    private initAgentMail(): void {
        this.agentmailApiKey = process.env.AGENTMAIL_API_KEY as string;
        this.agentmailInboxId = process.env.AGENTMAIL_INBOX_ID as string;
        this.provider = 'agentmail';

        // WHY log the inbox: with AgentMail the inbox *is* the From address. This is
        // the single most useful boot line — it tells you exactly what recipients see.
        this.logger.log(
            `Mail provider: agentmail (HTTPS 443) | sending as ${this.agentmailInboxId} | ${this.agentmailBaseUrl}`,
        );
    }

    private async sendViaAgentMail(
        to: string,
        subject: string,
        html: string,
        text?: string,
    ): Promise<SendMailResult> {
        const url = `${this.agentmailBaseUrl}/v0/inboxes/${encodeURIComponent(
            this.agentmailInboxId as string,
        )}/messages/send`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${this.agentmailApiKey}`,
            },
            body: JSON.stringify({
                // `to` is AgentMail's Addresses type: a single address or a list.
                to,
                subject,
                html,
                text: text ?? this.plainTextFromHtml(html),
            }),
            // WHY: hard ceiling so a hung connection fails fast instead of 502-ing.
            signal: AbortSignal.timeout(this.timeoutMs),
        });

        const raw = await response.text();
        const body = this.parseJson(raw);

        if (!response.ok) {
            return {
                ok: false,
                error: this.describeAgentMailError(response.status, body, raw),
            };
        }

        return { ok: true, messageId: body?.message_id ?? undefined };
    }

    /**
     * WHY parse the body instead of just using statusText:
     * AgentMail returns { name, code, message, fix } and `fix` names the concrete
     * action that resolves the problem. A generic "Request failed" hides all of it.
     */
    private describeAgentMailError(
        status: number,
        body: any,
        raw: string,
    ): string {
        const parts: string[] = [`HTTP ${status}`];

        if (body?.code) {
            parts.push(`code=${body.code}`);
        }
        if (body?.message) {
            parts.push(String(body.message));
        }
        if (body?.errors) {
            parts.push(`errors=${JSON.stringify(body.errors)}`);
        }
        if (body?.fix) {
            parts.push(`fix: ${body.fix}`);
        }
        if (parts.length === 1 && raw) {
            parts.push(raw.slice(0, 300));
        }

        return parts.join(' | ');
    }

    private parseJson(raw: string): any {
        if (!raw) {
            return null;
        }
        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    }

    /**
     * WHY: an HTML-only message scores worse with spam filters and renders badly in
     * text clients. If the caller passes no plain text, derive a crude version so the
     * message is multipart instead of HTML-only.
     */
    private plainTextFromHtml(html: string): string | undefined {
        if (!html) {
            return undefined;
        }
        return (
            html
                .replace(/<style[\s\S]*?<\/style>/gi, ' ')
                .replace(/<script[\s\S]*?<\/script>/gi, ' ')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 2000) || undefined
        );
    }

    // ----------------------------------------------------------------------- SMTP

    private initSmtp(): void {
        if (!nodemailer) {
            this.configError = 'nodemailer module is not installed';
            this.logger.error(this.configError);
            return;
        }

        const port = Number(process.env.SMTP_PORT);
        if (!Number.isInteger(port) || port <= 0 || port > 65535) {
            this.configError = `SMTP_PORT is not a valid port number: "${process.env.SMTP_PORT}"`;
            this.logger.error(`${this.configError}. Email sending is DISABLED.`);
            return;
        }

        // Port/TLS pairing must match or the handshake hangs instead of erroring.
        //   465 -> implicit TLS (secure: true)
        //   587 -> STARTTLS     (secure: false, upgraded)
        //  2525 -> STARTTLS     (secure: false, upgraded) — the port for hosts that
        //          block 587. Render Free permits 2525 and nothing else.
        const secure = process.env.SMTP_SECURE === 'true';
        if (secure && port === 587) {
            this.logger.warn(
                'SMTP_SECURE=true with port 587 will likely hang; 587 expects secure=false (STARTTLS).',
            );
        }
        if (!secure && port === 465) {
            this.logger.warn(
                'SMTP_SECURE=false with port 465 will likely hang; 465 expects secure=true (implicit TLS).',
            );
        }

        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure,
            // WHY: on 587/2525 STARTTLS is opportunistic by default, so the client can
            // fall back to plaintext and send credentials in clear. Make it mandatory.
            requireTLS: !secure,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
            },
            connectionTimeout: this.timeoutMs,
            greetingTimeout: 8_000,
            socketTimeout: 20_000,
            // WHY pool: providers throttle per-connection and reject bursts.
            pool: true,
            maxConnections: 1,
            maxMessages: 30,
            tls: { minVersion: 'TLSv1.2' },
        });

        this.provider = 'smtp';
        this.logger.log(
            `Mail provider: smtp | ${process.env.SMTP_HOST}:${port} (secure=${secure}) | from ${process.env.SMTP_FROM}`,
        );
    }

    private async sendViaSmtp(
        to: string,
        subject: string,
        html: string,
        text?: string,
    ): Promise<SendMailResult> {
        const info = await this.transporter.sendMail({
            // WHY no hardcoded fallback: previously this defaulted to a personal Gmail
            // address, which hides a config bug and sends from an unverified sender.
            from: process.env.SMTP_FROM,
            to,
            subject,
            html,
            text,
        });

        return { ok: true, messageId: info?.messageId };
    }

    // ------------------------------------------------------------------ bootstrap

    /**
     * WHY not awaited: on a host that blackholes SMTP, verify() waits for the
     * connection timeout, and Render Free cold-starts would inherit that delay.
     * It is a health signal, not a boot requirement — run it in the background.
     */
    onModuleInit(): void {
        if (!this.provider) {
            return;
        }
        // Safe without .catch(): checkConnection has its own try/catch and never rejects.
        void this.checkConnection();
    }

    private async checkConnection(): Promise<void> {
        try {
            if (this.provider === 'agentmail') {
                // Cheap authenticated call: proves the API key works before a user
                // ever needs a password reset.
                const response = await fetch(`${this.agentmailBaseUrl}/v0/inboxes`, {
                    headers: { Authorization: `Bearer ${this.agentmailApiKey}` },
                    signal: AbortSignal.timeout(this.timeoutMs),
                });

                if (response.ok) {
                    this.logger.log('AgentMail credentials verified; mail is ready');
                } else {
                    const raw = await response.text();
                    this.logger.warn(
                        `AgentMail health check returned HTTP ${response.status} (${raw.slice(0, 200)}). ` +
                            'Sending may still work; check AGENTMAIL_API_KEY and AGENTMAIL_INBOX_ID.',
                    );
                }
                return;
            }

            await this.transporter.verify();
            this.logger.log('SMTP server is ready');
        } catch (error) {
            this.logger.error(
                `Mail health check failed: ${this.describeError(error)}. ` +
                    'Emails will fail until this is fixed.',
            );
        }
    }

    // ------------------------------------------------------------------- public API

    async sendMail(
        to: string,
        subject: string,
        html: string,
        text?: string,
    ): Promise<SendMailResult> {
        if (!this.provider) {
            const error = this.configError ?? 'No mail provider configured';
            this.logger.warn(`Skipping email to ${to}: ${error}`);
            return { ok: false, error };
        }

        if (!to || !subject || !html) {
            const error =
                'sendMail called with an empty recipient, subject or body';
            this.logger.warn(error);
            return { ok: false, error };
        }

        try {
            const result =
                this.provider === 'agentmail'
                    ? await this.sendViaAgentMail(to, subject, html, text)
                    : await this.sendViaSmtp(to, subject, html, text);

            if (result.ok) {
                this.logger.log(
                    `Email sent to ${to} via ${this.provider}: ${result.messageId}`,
                );
            } else {
                this.logger.error(
                    `Failed sending email to ${to} via ${this.provider}: ${result.error}`,
                );
            }

            return result;
        } catch (error) {
            // WHY swallow: a failed email must not fail the business operation that
            // triggered it (registration, password reset). The caller decides.
            const message = this.describeError(error);
            this.logger.error(`Failed sending email to ${to}: ${message}`);
            return { ok: false, error: message };
        }
    }

    /** Turns any error into one diagnosable line instead of `[object Object]`. */
    private describeError(error: unknown): string {
        if (!error || typeof error !== 'object') {
            return String(error);
        }

        const err = error as {
            name?: string;
            code?: string;
            response?: string;
            message?: string;
        };

        const parts = [err.message ?? 'unknown error'];

        // WHY name: AbortSignal.timeout rejects with a DOMException named TimeoutError,
        // which carries no `code` — without this it just says "The operation was aborted".
        if (err.name && err.name !== 'Error') {
            parts.push(`name=${err.name}`);
        }
        if (err.code) {
            parts.push(`code=${err.code}`);
        }
        if (err.response) {
            // SMTP server's own reply, e.g. "550 unverified sender" — the most useful
            // part, and the one a generic logger.error used to hide.
            parts.push(`server=${err.response}`);
        }

        return parts.join(' | ');
    }
}
