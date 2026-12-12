import { Module } from '@nestjs/common';
import { ReferencesController } from './references.controller';
import { ReferencesRepository } from './references.repository';
import { ReferencesService } from './references.service';

@Module({
  controllers: [ReferencesController],
  providers: [ReferencesRepository, ReferencesService],
})
export class ReferencesModule {}
