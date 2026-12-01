from calendar import monthrange
from datetime import date, timedelta
from typing import Literal, Optional, Tuple

DatePreset = Literal[
    "this_week",
    "this_month",
    "last_month",
    "last_3_months",
    "this_year",
    "custom",
]


def resolve_date_range(
    preset: DatePreset = "this_month",
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    today: Optional[date] = None,
) -> Tuple[date, date]:
    ref = today or date.today()

    if preset == "custom" and start_date and end_date:
        return (start_date, end_date) if start_date <= end_date else (end_date, start_date)

    if preset == "this_week":
        start = ref - timedelta(days=ref.weekday())
        end = start + timedelta(days=6)
        return start, end

    if preset == "this_month":
        start = date(ref.year, ref.month, 1)
        end = date(ref.year, ref.month, monthrange(ref.year, ref.month)[1])
        return start, end

    if preset == "last_month":
        if ref.month == 1:
            y, m = ref.year - 1, 12
        else:
            y, m = ref.year, ref.month - 1
        start = date(y, m, 1)
        end = date(y, m, monthrange(y, m)[1])
        return start, end

    if preset == "last_3_months":
        m = ref.month - 2
        y = ref.year
        while m <= 0:
            m += 12
            y -= 1
        start = date(y, m, 1)
        end = date(ref.year, ref.month, monthrange(ref.year, ref.month)[1])
        return start, end

    if preset == "this_year":
        return date(ref.year, 1, 1), date(ref.year, 12, 31)

    start = date(ref.year, ref.month, 1)
    end = date(ref.year, ref.month, monthrange(ref.year, ref.month)[1])
    return start, end
