# -*- coding: utf-8 -*-
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from app.db.session import get_session
from app.db.models import Project, User, WordPressSite
from app.schemas.project import ProjectCreate, ProjectRead
from typing import List, Optional
from pydantic import BaseModel

router = APIRouter()


class ProjectWithSitesRead(BaseModel):
    id: int
    user_id: int
    name: str
    description: Optional[str] = None
    wordpress_sites: List[dict] = []

    class Config:
        from_attributes = True


@router.post("", response_model=ProjectRead)
@router.post("/", response_model=ProjectRead)
def create_project(project: ProjectCreate, session: Session = Depends(get_session)):
    user = session.exec(select(User)).first()
    if not user:
        user = User(email="admin@example.com", hashed_password="hashed_default_password")
        session.add(user)
        session.commit()
        session.refresh(user)

    db_project = Project.from_orm(project)
    db_project.user_id = user.id
    session.add(db_project)
    session.commit()
    session.refresh(db_project)
    return db_project


@router.get("", response_model=List[ProjectRead])
@router.get("/", response_model=List[ProjectRead])
def get_projects(session: Session = Depends(get_session)):
    projects = session.exec(select(Project)).all()
    if not projects:
        user = session.exec(select(User)).first()
        if not user:
            user = User(email="admin@example.com", hashed_password="hashed_default_password")
            session.add(user)
            session.commit()
            session.refresh(user)
        default_proj = Project(user_id=user.id, name="Dự Án Mặc Định")
        session.add(default_proj)
        session.commit()
        session.refresh(default_proj)
        projects = [default_proj]
    return projects


@router.get("/{project_id}", response_model=ProjectRead)
def get_project(project_id: int, session: Session = Depends(get_session)):
    project = session.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.put("/{project_id}", response_model=ProjectRead)
def update_project(project_id: int, project_update: ProjectCreate, session: Session = Depends(get_session)):
    project = session.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    project.name = project_update.name
    if project_update.description is not None:
        project.description = project_update.description
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


@router.delete("/{project_id}")
def delete_project(project_id: int, session: Session = Depends(get_session)):
    project = session.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    session.delete(project)
    session.commit()
    return {"message": "Project deleted successfully", "id": project_id}


@router.post("/test-connection")
def test_connection(data: dict):
    from app.services.cms import CMSService
    cms_type = data.get("cms_type")
    credentials = data.get("credentials")
    if not cms_type or not credentials:
        raise HTTPException(status_code=400, detail="Missing cms_type or credentials")
    
    result = CMSService.test_connection(cms_type, credentials)
    return result
