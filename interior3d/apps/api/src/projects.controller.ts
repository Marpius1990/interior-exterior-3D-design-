import { BadRequestException, Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ProjectModel, ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  create(@Body() body: { name?: string }) {
    if (!body?.name) throw new BadRequestException('name obbligatorio');
    return this.projects.create(body.name);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.projects.get(id);
  }

  @Put(':id/model')
  updateModel(@Param('id') id: string, @Body() model: ProjectModel) {
    return this.projects.updateModel(id, model);
  }
}
