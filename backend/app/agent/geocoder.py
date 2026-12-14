"""Pakistani city and popular housing society geocoding fallback for external feeds."""

from typing import Optional, Tuple

CITY_SOCIETY_COORDS = {
    ("lahore", "raiwind road"): (31.3842, 74.2294),
    ("lahore", "dha defence"): (31.4697, 74.4559),
    ("lahore", "bahria town"): (31.3676, 74.1806),
    ("lahore", "johar town"): (31.4691, 74.2728),
    ("lahore", "gulberg"): (31.5102, 74.3441),
    ("lahore", "model town"): (31.4839, 74.3257),
    ("karachi", "clifton"): (24.8138, 67.0300),
    ("karachi", "dha defence"): (24.7834, 67.0714),
    ("karachi", "gulshan-e-iqbal"): (24.9204, 67.0942),
    ("karachi", "pechs"): (24.8719, 67.0598),
    ("islamabad", "sector f-10"): (33.6941, 73.0124),
    ("islamabad", "bahria enclave"): (33.6869, 73.2255),
    ("islamabad", "gulberg greens"): (33.6119, 73.1645),
    ("islamabad", "dha defence"): (33.5326, 73.1538),
    ("rawalpindi", "bahria town"): (33.4956, 73.1128),
    ("faisalabad", "canal road"): (31.4258, 73.1492),
    ("multan", "dha multan"): (30.2649, 71.5471),
    ("peshawar", "hayatabad"): (33.9781, 71.4342),
    ("quetta", "jinnah town"): (30.2072, 66.9885),
    ("gujranwala", "citi housing"): (32.2261, 74.1624),
    ("sialkot", "cantt"): (32.5174, 74.5138),
}

CITY_CENTERS = {
    "lahore": (31.5204, 74.3587),
    "karachi": (24.8607, 67.0011),
    "islamabad": (33.6844, 73.0479),
    "rawalpindi": (33.5651, 73.0169),
    "faisalabad": (31.4504, 73.1350),
    "multan": (30.1575, 71.5249),
    "peshawar": (34.0151, 71.5249),
    "quetta": (30.1798, 66.9750),
    "gujranwala": (32.1877, 74.1945),
    "sialkot": (32.4945, 74.5229),
}


def resolve_coordinates(
    city: str,
    area: str,
    latitude: Optional[float],
    longitude: Optional[float],
    is_exact: bool,
) -> Tuple[Optional[float], Optional[float], bool]:
    """Return existing coordinates or approximate city/society center when feed omits lat/lng."""
    if latitude is not None and longitude is not None:
        return latitude, longitude, is_exact

    c_key = (city or "").strip().lower()
    a_key = (area or "").strip().lower()

    for (ck, ak), coords in CITY_SOCIETY_COORDS.items():
        if ck == c_key and (ak in a_key or a_key in ak):
            return coords[0], coords[1], False

    if c_key in CITY_CENTERS:
        lat, lng = CITY_CENTERS[c_key]
        return lat, lng, False
    return None, None, False
