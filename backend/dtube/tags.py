from pathlib import Path

from mutagen.mp4 import MP4, MP4Cover

from .naming import iso_date

# iTunes media kinds, which some players use to tell podcasts and audiobooks from music.
MEDIA_KIND_AUDIOBOOK = 2
MEDIA_KIND_PODCAST = 21


def _save(path: Path, fields: dict, cover=None):
    audio = MP4(path)
    for key, value in fields.items():
        if value not in (None, ""):
            audio[key] = [value]
    if cover and Path(cover).exists():
        audio["covr"] = [MP4Cover(Path(cover).read_bytes(), imageformat=MP4Cover.FORMAT_JPEG)]
    audio.save()


def write_audio_tags(path: Path, video, album: str, album_artist: str, track: int, cover=None):
    _save(path, {
        "\xa9nam": video["title"],
        "\xa9ART": video["channel"] or album_artist,
        "\xa9alb": album,
        "aART": album_artist,
        "trkn": (track, 0),
        "\xa9day": video["upload_date"][:4],
    }, cover)


def write_podcast_tags(path: Path, video, podcast: str, author: str, episode: int, cover=None):
    """Audiobookshelf reads the episode's title, number, date and show notes from these."""
    author = author or video["channel"] or podcast
    _save(path, {
        "\xa9nam": video["title"],
        "\xa9alb": podcast,
        "\xa9ART": author,
        "aART": author,
        "trkn": (episode, 0),
        "\xa9day": iso_date(video["upload_date"]),
        "\xa9cmt": video["description"],
        "desc": video["description"],
        "\xa9gen": "Podcast",
        "stik": MEDIA_KIND_PODCAST,
    }, cover)


def write_audiobook_tags(path: Path, video, book: str, author: str, track: int, cover=None):
    _save(path, {
        "\xa9nam": video["title"],
        "\xa9alb": book,
        "\xa9ART": author,
        "aART": author,
        "trkn": (track, 0),
        "\xa9day": video["upload_date"][:4],
        "\xa9gen": "Audiobook",
        "stik": MEDIA_KIND_AUDIOBOOK,
    }, cover)
