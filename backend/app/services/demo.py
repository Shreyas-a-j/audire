from app.core.config import Settings
from app.core.errors import ServiceError
from app.repositories.demo import DemoRepository


class DemoService:
    def __init__(self, repository: DemoRepository, settings: Settings):
        self.repository, self.settings = repository, settings

    def summary(self) -> dict:
        if not self.settings.demo_mode:
            raise ServiceError("demo_disabled", "Demo mode is disabled.", 404)
        school = self.repository.school()
        if school is None:
            raise ServiceError("demo_not_initialized", "Demo data has not been initialized.")
        return self.repository.summary(school)
