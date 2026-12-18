import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ParseController } from './parse.controller';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  controllers: [HealthController, ProjectsController, ParseController],
  providers: [ProjectsService],
})
export class AppModule {}
