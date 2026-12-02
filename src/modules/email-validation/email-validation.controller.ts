import { Controller } from '@nestjs/common';
import { EmailValidationService } from './email-validation.service';

@Controller('email-validation')
export class EmailValidationController {
  constructor(private readonly emailValidationService: EmailValidationService) {}
}
