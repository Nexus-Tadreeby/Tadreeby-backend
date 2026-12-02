
import { Injectable } from '@nestjs/common';
import { EmailValidationResult } from './interfaces/email-validation-result.interface';


@Injectable()
export class EmailValidationService {
    normalizeEmail(email: string): string {
        return email.trim().toLowerCase();
    }

    validateEmail(email: string): EmailValidationResult {
        const normalized = this.normalizeEmail(email);

        if (!normalized) {
            return this.invalid('Email is required');
        }

        if (
            normalized.length > 254 ||
            normalized.includes(' ') ||
            normalized.includes('..')
        ) {
            return this.invalid('Please enter a valid email address');
        }

        const parts = normalized.split('@');

        if (parts.length !== 2) {
            return this.invalid('Please enter a valid email address');
        }

        const [localPart, domain] = parts;

        if (
            !localPart ||
            localPart.length > 64 ||
            localPart.startsWith('.') ||
            localPart.endsWith('.') ||
            !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(localPart)
        ) {
            return this.invalid('Invalid email username before @');
        }

        const labels = domain.split('.');
        const labelRegex = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

        if (
            domain.length < 3 ||
            domain.length > 253 ||
            labels.length < 2 ||
            labels.some((label) => !labelRegex.test(label))
        ) {
            return this.invalid('Please enter a valid email domain');
        }

        const tld = labels[labels.length - 1];

        if (!/^[a-z]{2,12}$/.test(tld)) {
            return this.invalid('Please enter a valid email domain');
        }

        // Known provider domain typos
        const knownTypo = this.providerDomainTypos[domain];

        if (knownTypo) {
            return this.invalid(
                `Invalid email domain. Did you mean ${knownTypo}?`,
                `${localPart}@${knownTypo}`,
            );
        }

        // Major provider TLD validation
        const provider = labels[0];
        const allowedTlds = this.providerAllowedTlds[provider];
        const providerDomain = labels.slice(1).join('.');

        if (allowedTlds && !allowedTlds.includes(providerDomain)) {
            const suggestedDomain = `${provider}.${allowedTlds[0]}`;

            return this.invalid(
                `Invalid email domain. Did you mean ${suggestedDomain}?`,
                `${localPart}@${suggestedDomain}`,
            );
        }

        // Recognized TLD validation
        if (!this.validTlds.has(tld)) {
            const suggestedTld = this.suggestTld(tld);

            if (suggestedTld) {
                const suggestedDomain = [
                    ...labels.slice(0, -1),
                    suggestedTld,
                ].join('.');

                return this.invalid(
                    `Unrecognized extension '.${tld}'. Did you mean ${suggestedDomain}?`,
                    `${localPart}@${suggestedDomain}`,
                );
            }

            return this.invalid(`Unrecognized email extension '.${tld}'`);
        }

        // Academic second-level typo detection
        if (labels.length >= 3) {
            const secondLevel = labels[labels.length - 2];

            if (['eddu', 'ed', 'eduu'].includes(secondLevel)) {
                const fixedDomain = [
                    ...labels.slice(0, -2),
                    'edu',
                    tld,
                ].join('.');

                return this.invalid(
                    `Did you mean ${fixedDomain}?`,
                    `${localPart}@${fixedDomain}`,
                );
            }
        }

        // Fuzzy provider typo detection
        const knownSafeDomain = this.knownSafeComDomains.has(domain);

        const shouldFuzzyCheck =
            labels.length === 2 &&
            !knownSafeDomain &&
            (tld === 'com' ||
                (tld === 'om' && labels[0].endsWith('c')));

        if (shouldFuzzyCheck) {
            const suggestion = this.findClosestProvider(domain);

            if (suggestion && suggestion !== domain) {
                return this.invalid(
                    `Did you mean ${suggestion}?`,
                    `${localPart}@${suggestion}`,
                );
            }
        }

        // Academic email detection
        const academicInfo = this.detectAcademicEmail(domain, labels);

        return {
            isValid: true,
            isAcademic: academicInfo.isAcademic,
            universityName: academicInfo.universityName,
        };
    }

    private invalid(
        errorMessage: string,
        suggestedEmail?: string,
    ): EmailValidationResult {
        return {
            isValid: false,
            errorMessage,
            suggestedEmail,
            isAcademic: false,
        };
    }

    private readonly providerAllowedTlds: Record<string, string[]> = {
        gmail: ['com'],
        googlemail: ['com'],
        icloud: ['com'],
        me: ['com'],
        mac: ['com'],
        aol: ['com'],
        ymail: ['com'],
        msn: ['com'],
        proton: ['me'],
        protonmail: ['com', 'ch'],
        hotmail: ['com', 'co.uk', 'fr', 'de', 'es', 'it', 'ca', 'sa'],
        outlook: ['com', 'sa', 'ae', 'fr', 'de', 'co.uk', 'es', 'it', 'jp'],
        live: ['com', 'co.uk', 'fr', 'de', 'ca', 'nl'],
        yahoo: ['com', 'co.uk', 'fr', 'de', 'ca', 'in', 'jp', 'es', 'it', 'ae'],
        zoho: ['com', 'eu', 'in'],
    };

    private readonly providerDomainTypos: Record<string, string> = {
        'gmial.com': 'gmail.com',
        'gamil.com': 'gmail.com',
        'gmal.com': 'gmail.com',
        'gmai.com': 'gmail.com',
        'gmaill.com': 'gmail.com',
        'gnail.com': 'gmail.com',
        'gimail.com': 'gmail.com',
        'gamail.com': 'gmail.com',
        'gmaik.com': 'gmail.com',
        'gmailc.om': 'gmail.com',
        'hotmal.com': 'hotmail.com',
        'hotmial.com': 'hotmail.com',
        'hotmai.com': 'hotmail.com',
        'hotmil.com': 'hotmail.com',
        'hotmaill.com': 'hotmail.com',
        'hotmailc.om': 'hotmail.com',
        'outlok.com': 'outlook.com',
        'outllok.com': 'outlook.com',
        'outloook.com': 'outlook.com',
        'outook.com': 'outlook.com',
        'outlookc.om': 'outlook.com',
        'yaho.com': 'yahoo.com',
        'yahooo.com': 'yahoo.com',
        'yhoo.com': 'yahoo.com',
        'yaoo.com': 'yahoo.com',
        'yahooc.om': 'yahoo.com',
        'iclod.com': 'icloud.com',
        'icoud.com': 'icloud.com',
        'icluod.com': 'icloud.com',
        'protomail.com': 'protonmail.com',
        'protonmal.com': 'protonmail.com',
    };

    private readonly knownSafeComDomains = new Set([
        'gmail.com',
        'yahoo.com',
        'hotmail.com',
        'outlook.com',
        'icloud.com',
        'live.com',
        'protonmail.com',
        'aol.com',
        'mail.com',
        'ymail.com',
        'zoho.com',
        'gmx.com',
        'msn.com',
        'me.com',
        'mac.com',
        'hey.com',
        'fastmail.com',
    ]);

    private readonly validTlds = new Set([
        'com', 'net', 'org', 'edu', 'gov', 'mil', 'int', 'info',
        'biz', 'name', 'pro', 'coop', 'aero', 'museum',
        'io', 'co', 'me', 'app', 'dev', 'ai', 'tech', 'cloud',
        'online', 'site', 'store', 'academy', 'university',
        'college', 'school', 'email', 'digital', 'studio',
        'solutions', 'systems', 'network', 'services', 'agency',
        'media', 'xyz', 'tv', 'cc', 'eu',
        'ps', 'jo', 'eg', 'sa', 'ae', 'kw', 'qa', 'bh',
        'om', 'lb', 'sy', 'iq', 'ye', 'ly', 'tn', 'dz',
        'ma', 'sd', 'mr', 'so', 'dj', 'km',
        'us', 'uk', 'ca', 'au', 'nz', 'de', 'fr', 'es',
        'it', 'nl', 'be', 'ch', 'at', 'se', 'no', 'dk',
        'fi', 'ie', 'pt', 'pl', 'cz', 'gr', 'tr', 'ru',
        'ua', 'in', 'pk', 'bd', 'my', 'sg', 'id', 'ph',
        'th', 'vn', 'jp', 'kr', 'cn', 'tw', 'hk', 'br',
        'ar', 'mx', 'cl', 'za', 'ng', 'ke', 'il',
    ]);

    private readonly universities: Record<string, string> = {
        'iugaza.edu.ps': 'Islamic University of Gaza',
        'alazhar.edu.ps': 'Al-Azhar University - Gaza',
        'alaqsa.edu.ps': 'Al-Aqsa University',
        'up.edu.ps': 'University of Palestine',
        'ucas.edu.ps': 'University College of Applied Sciences',
        'ptuk.edu.ps': 'Palestine Technical University - Kadoorie',
        'najah.edu': 'An-Najah National University',
        'birzeit.edu': 'Birzeit University',
        'ppu.edu': 'Palestine Polytechnic University',
        'aaup.edu': 'Arab American University',
        'qou.edu': 'Al-Quds Open University',
        'alquds.edu': 'Al-Quds University',
        'bethlehem.edu': 'Bethlehem University',
        'hebron.edu': 'Hebron University',
    };

    private detectAcademicEmail(
        domain: string,
        labels: string[],
    ): { isAcademic: boolean; universityName?: string } {
        for (const [universityDomain, universityName] of Object.entries(
            this.universities,
        )) {
            if (
                domain === universityDomain ||
                domain.endsWith(`.${universityDomain}`)
            ) {
                return { isAcademic: true, universityName };
            }
        }

        const last = labels[labels.length - 1];
        const secondLast = labels[labels.length - 2];

        return {
            isAcademic:
                last === 'edu' ||
                last === 'university' ||
                secondLast === 'edu' ||
                secondLast === 'ac',
        };
    }

    private suggestTld(tld: string): string | undefined {
        const directMap: Record<string, string> = {
            comm: 'com',
            comk: 'com',
            con: 'com',
            cmo: 'com',
            ocm: 'com',
            coom: 'com',
            vom: 'com',
            xom: 'com',
            nett: 'net',
            ner: 'net',
            orgg: 'org',
            ogr: 'org',
            eduu: 'edu',
            eddu: 'edu',
            eud: 'edu',
            pss: 'ps',
            joo: 'jo',
            egg: 'eg',
            saa: 'sa',
        };

        if (directMap[tld]) {
            return directMap[tld];
        }

        if (tld.startsWith('com') && tld.length > 3) return 'com';
        if (tld.startsWith('edu') && tld.length > 3) return 'edu';
        if (tld.startsWith('org') && tld.length > 3) return 'org';
        if (tld.startsWith('net') && tld.length > 3) return 'net';

        return undefined;
    }

    private findClosestProvider(domain: string): string | undefined {
        const targets = [
            'gmail.com',
            'yahoo.com',
            'hotmail.com',
            'outlook.com',
            'icloud.com',
            'protonmail.com',
        ];

        let bestMatch: string | undefined;
        let bestDistance = 3;

        for (const target of targets) {
            const distance = this.levenshtein(domain, target);

            if (distance > 0 && distance < bestDistance) {
                bestDistance = distance;
                bestMatch = target;
            }
        }

        return bestDistance <= 2 ? bestMatch : undefined;
    }

    private levenshtein(a: string, b: string): number {
        const m = a.length;
        const n = b.length;

        const dp: number[][] = Array.from(
            { length: m + 1 },
            () => Array(n + 1).fill(0),
        );

        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;

        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;

                dp[i][j] = Math.min(
                    dp[i - 1][j] + 1,
                    dp[i][j - 1] + 1,
                    dp[i - 1][j - 1] + cost,
                );
            }
        }

        return dp[m][n];
    }
}
