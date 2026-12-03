import { Test, TestingModule } from '@nestjs/testing';
import { EmailValidationController } from './email-validation.controller';
import { EmailValidationService } from './email-validation.service';

describe('EmailValidationController', () => {
  let controller: EmailValidationController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EmailValidationController],
      providers: [EmailValidationService],
    }).compile();

    controller = module.get<EmailValidationController>(EmailValidationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
