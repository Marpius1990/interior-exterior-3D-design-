import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface ProjectModel {
  walls: unknown[];
  openings: unknown[];
  rooms: unknown[];
  placements: unknown[];
}

export interface Project {
  id: string;
  name: string;
  model: ProjectModel;
  updatedAt: string;
}

/**
 * Archivio in memoria per far partire l'app senza database.
 * Da sostituire con un repository su PostgreSQL/PostGIS (vedi db/schema.sql).
 */
@Injectable()
export class ProjectsService {
  private readonly projects = new Map<string, Project>();

  create(name: string): Project {
    const project: Project = {
      id: randomUUID(),
      name,
      model: { walls: [], openings: [], rooms: [], placements: [] },
      updatedAt: new Date().toISOString(),
    };
    this.projects.set(project.id, project);
    return project;
  }

  get(id: string): Project {
    const project = this.projects.get(id);
    if (!project) throw new NotFoundException(`Progetto ${id} non trovato`);
    return project;
  }

  updateModel(id: string, model: ProjectModel): Project {
    const project = this.get(id);
    project.model = model;
    project.updatedAt = new Date().toISOString();
    return project;
  }
}
