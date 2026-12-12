import { Module } from '@nestjs/common';
import { PageReader } from '../links/page-reader';
import { ThemesModule } from '../themes/themes.module';
import { ReferencesController } from './references.controller';
import { ReferencesRepository } from './references.repository';
import { ReferencesService } from './references.service';
import { SuggestionService } from './suggestion.service';

@Module({
  imports: [ThemesModule],
  controllers: [ReferencesController],
  providers: [ReferencesRepository, ReferencesService, SuggestionService, PageReader],
})
export class ReferencesModule {}
