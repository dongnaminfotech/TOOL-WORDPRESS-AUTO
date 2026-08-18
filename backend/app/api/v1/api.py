# -*- coding: utf-8 -*-
from fastapi import APIRouter
from app.api.v1.endpoints import (
    users,
    projects,
    sources,
    posts,
    auth,
    schedules,
    ai_providers,
    jobs,
    articles,
    wordpress_sites,
    blogger_sites,
    dashboard,
    products,
    categories,
    settings,
)

api_router = APIRouter()
api_router.include_router(dashboard.router, tags=["dashboard"], prefix="/dashboard")
api_router.include_router(auth.router, tags=["auth"], prefix="/auth")
api_router.include_router(users.router, tags=["users"], prefix="/users")
api_router.include_router(projects.router, tags=["projects"], prefix="/projects")
api_router.include_router(products.router, tags=["products"], prefix="/products")
api_router.include_router(categories.router, tags=["categories"], prefix="/categories")
api_router.include_router(sources.router, tags=["sources"], prefix="/sources")
api_router.include_router(posts.router, tags=["posts"], prefix="/posts")
api_router.include_router(schedules.router, tags=["schedules"], prefix="/schedules")
api_router.include_router(ai_providers.router, tags=["ai-providers"], prefix="/ai-providers")
api_router.include_router(jobs.router, tags=["jobs"], prefix="/jobs")
api_router.include_router(articles.router, tags=["articles"], prefix="/articles")
api_router.include_router(wordpress_sites.router, tags=["wordpress-sites"], prefix="/wordpress-sites")
api_router.include_router(blogger_sites.router, tags=["blogger-sites"], prefix="/blogger-sites")
api_router.include_router(settings.router, tags=["settings"], prefix="/settings")