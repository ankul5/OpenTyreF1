from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as OrmSession

from app.database import get_db
from app.services.live_feed import get_live_feed

router = APIRouter(prefix="/api/live", tags=["live"])


@router.get("/feed")
def live_feed(db: OrmSession = Depends(get_db)):
    """Everything the Live tab needs in one call: the session most relevant
    to right now (whatever state it's in), the last completed session, and
    what's coming up next.
    """
    return get_live_feed(db)
