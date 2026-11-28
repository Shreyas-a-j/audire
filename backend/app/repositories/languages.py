from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Announcement, Translation


class LanguageRepository:
    def __init__(self, session: Session):
        self.session = session

    def versions(self, announcement: Announcement) -> list[Translation]:
        return list(
            self.session.scalars(
                select(Translation)
                .where(
                    Translation.announcement_id == announcement.id,
                    Translation.school_id == announcement.school_id,
                    Translation.revision == announcement.revision,
                )
                .order_by(Translation.language)
            )
        )

    def version(self, announcement: Announcement, language: str) -> Translation | None:
        return next((row for row in self.versions(announcement) if row.language == language), None)
