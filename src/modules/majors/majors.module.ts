import { Module } from '@nestjs/common';

import { MajorsController } from './majors.controller';
import { MajorsService } from './majors.service';
import { DatabaseModule } from '../../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [MajorsController],
  providers: [MajorsService],
  exports: [MajorsService],
})
export class MajorsModule { }