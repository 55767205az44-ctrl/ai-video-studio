import io
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

import arabic_reshaper
import requests
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFont, ImageStat


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output"
OUTPUT.mkdir(exist_ok=True)


def parse_issue():
    body = os.environ.get("ISSUE_BODY", "")
    title = os.environ.get("ISSUE_TITLE", "مشروع NOVA")
    values = {}
    for line in body.splitlines():
        if ":" in line:
            key, value = line.split(":", 1)
            values[key.strip()] = value.strip()

    idea = values.get("الفكرة", title)
    style = values.get("النمط", "سينمائي")
    size = values.get("المقاس", "9:16")
    duration = int(re.sub(r"\D", "", values.get("المدة", "30")) or "30")
    duration = min(max(duration, 15), 60)
    return {
        "title": title.replace("إنشاء فيديو احترافي:", "").strip(),
        "idea": idea,
        "style": style,
        "size": size,
        "duration": duration,
    }


def ask_github_models(project):
    prompt = (
        "أنت مخرج ومصمم سيناريو إعلانات عربية. "
        "أعد JSON صالحًا فقط يحتوي title و voice_over و scenes. "
        "scenes مصفوفة من 5 إلى 6 عناصر، كل عنصر يحتوي image_prompt وtext."
        f"\nالفكرة: {project['idea']}"
        f"\nالنمط: {project['style']}"
        f"\nالمدة: {project['duration']} ثانية"
    )
    models = ["openai/gpt-4o-mini", "openai/gpt-4.1-mini"]
    for model in models:
        try:
            response = requests.post(
                "https://models.github.ai/inference/chat/completions",
                headers={
                    "Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
                    "Accept": "application/json",
                    "X-GitHub-Api-Version": "2022-11-28",
                },
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": "أنت مخرج فيديو محترف تتحدث العربية وترد بـJSON فقط."},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.7,
                },
                timeout=45,
            )
            response.raise_for_status()
            raw = response.json()["choices"][0]["message"]["content"]
            match = re.search(r"\{.*\}", raw, re.S)
            if match:
                result = json.loads(match.group())
                if result.get("scenes"):
                    return result
        except Exception as error:
            print(f"GitHub Models model {model} failed: {error}", file=sys.stderr)
    return {
        "title": project["title"] or "مشروع NOVA",
        "voice_over": project["idea"],
        "scenes": [
            {"text": "افتتاحية ملهمة", "image_prompt": f"{project['style']} cinematic opening"},
            {"text": project["idea"], "image_prompt": f"{project['style']} cinematic product scene"},
            {"text": "تفاصيل تضفي معنى", "image_prompt": f"{project['style']} cinematic detail shot"},
            {"text": "لحظة الحركة والتواصل", "image_prompt": f"{project['style']} cinematic people"},
            {"text": "اكتشف القصة الآن", "image_prompt": f"{project['style']} cinematic closing"},
        ],
    }


def get_font():
    candidates = [
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate
    return None


def bidi(text):
    reshaped = arabic_reshaper.reshape(str(text))
    return get_display(reshaped)


def stock_search_terms(project, scene, index):
    idea = f"{project['idea']} {scene.get('image_prompt', '')}".lower()
    if any(word in idea for word in ["قهوة", "مقهى", "coffee", "cafe"]):
        return [
            "coffee shop interior",
            "barista coffee",
            "Arabic coffee",
            "Saudi coffee",
            "coffee cup table",
        ][index % 5]
    if any(word in idea for word in ["ذكاء", "ai", "computer", "تقنية", "الذكاء الاصطناعي"]):
        return [
            "computer office technology",
            "artificial intelligence circuit",
            "business technology meeting",
            "robotics laboratory",
            "computer data screen",
        ][index % 5]
    if any(word in idea for word in ["سفر", "travel", "طبيعة", "nature"]):
        return [
            "Saudi Arabia landscape",
            "desert travel",
            "mountain landscape",
            "city travel",
            "nature sunset",
        ][index % 5]
    return [
        "business office",
        "people conversation",
        "modern architecture",
        "creative team",
        "city skyline",
    ][index % 5]


def generate_images(project, scenes):
    font_path = get_font()
    regular = ImageFont.truetype(font_path, 52) if font_path else ImageFont.load_default()
    small = ImageFont.truetype(font_path, 28) if font_path else ImageFont.load_default()
    bold = ImageFont.truetype(font_path, 64) if font_path else ImageFont.load_default()

    is_landscape = project["size"] == "16:9"
    is_square = project["size"] == "1:1"
    if is_landscape:
        size = (1280, 720)
    elif is_square:
        size = (1080, 1080)
    else:
        size = (720, 1280)

    palette = ["#b9cbb0", "#7e9a76", "#3e4d43", "#d7caa8", "#9c8d72"]
    image_paths = []
    previous_photo = None

    for index, scene in enumerate(scenes):
        prompt = scene.get("image_prompt") or f"{project['style']} cinematic scene"
        seed = 1000 + index
        photo = None
        try:
            keywords = stock_search_terms(project, scene, index)
            search = requests.get(
                "https://commons.wikimedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": f"{keywords} filetype:bitmap",
                    "gsrnamespace": 6,
                    "gsrlimit": 12,
                    "prop": "imageinfo",
                    "iiprop": "url",
                    "iiurlwidth": size[0],
                    "format": "json",
                    "origin": "*",
                },
                headers={"User-Agent": "NOVA-Video-Studio/1.0 (GitHub Actions)"},
                timeout=45,
            )
            search.raise_for_status()
            pages = search.json().get("query", {}).get("pages", {})
            candidates = [page for page in pages.values() if page.get("imageinfo")]
            for candidate in candidates:
                url = candidate["imageinfo"][0].get("thumburl") or candidate["imageinfo"][0].get("url")
                if not url:
                    continue
                response = requests.get(
                    url,
                    headers={"User-Agent": "NOVA-Video-Studio/1.0 (GitHub Actions)"},
                    timeout=45,
                )
                response.raise_for_status()
                photo = Image.open(io.BytesIO(response.content)).convert("RGB")
                photo = photo.resize(size)
                break
        except Exception as error:
            print(f"Wikimedia Commons fallback failed for scene {index + 1}: {error}", file=sys.stderr)

        time.sleep(1)

        if photo is None:
            try:
                url = "https://image.pollinations.ai/prompt/" + urllib.parse.quote(
                    f"{prompt}, premium commercial photography, cinematic lighting, 35mm lens, no text",
                ) + f"?width={size[0]}&height={size[1]}&seed={seed}&nologo=true&enhance=true"
                response = requests.get(url, timeout=60)
                response.raise_for_status()
                photo = Image.open(io.BytesIO(response.content)).convert("RGB")
                photo = photo.resize(size)
            except Exception as error:
                print(f"Free image provider failed for scene {index + 1}: {error}", file=sys.stderr)

        if photo is not None:
            try:
                luminance = sum(ImageStat.Stat(photo.convert("L")).mean) / 1
                if luminance < 34:
                    print(f"Rejecting dark scene {index + 1}: luminance={luminance:.1f}", file=sys.stderr)
                    photo = previous_photo.copy() if previous_photo is not None else None
            except Exception:
                pass

        if photo is None:
            if previous_photo is not None:
                photo = previous_photo.copy()

        if photo is None:
            photo = Image.new("RGB", size, palette[index % len(palette)])
            draw = ImageDraw.Draw(photo)
            draw.rectangle((0, 0, size[0], size[1]), fill=palette[index % len(palette)])
            horizon = int(size[1] * 0.58)
            draw.rectangle((0, horizon, size[0], size[1]), fill="#26352d")
            sun_x = int(size[0] * (0.72 - index * 0.07))
            sun_y = int(size[1] * (0.28 + index * 0.025))
            sun_radius = int(min(size) * 0.09)
            draw.ellipse((sun_x-sun_radius, sun_y-sun_radius, sun_x+sun_radius, sun_y+sun_radius), fill="#dce7a7")
            table_x = int(size[0] * 0.18)
            table_y = int(size[1] * 0.64)
            table_width = int(size[0] * 0.64)
            draw.rounded_rectangle((table_x, table_y, table_x+table_width, table_y+int(size[1]*0.08)), radius=25, fill="#4b392d")
            draw.rectangle((table_x+int(table_width*0.18), table_y+int(size[1]*0.07), table_x+int(table_width*0.22), size[1]), fill="#342a24")
            draw.rectangle((table_x+int(table_width*0.78), table_y+int(size[1]*0.07), table_x+int(table_width*0.82), size[1]), fill="#342a24")

            line_y = int(size[1] * 0.52)
            for line in range(8):
                x = int(size[0] * (0.08 + line * 0.11))
                draw.line((x, line_y, x + int(size[0]*0.08), line_y-int(size[1]*0.12)), fill="#e7edc9", width=5)

        previous_photo = photo.convert("RGB").copy()
        overlay = Image.new("RGBA", size, (20, 28, 23, 110))
        photo = photo.convert("RGBA")
        photo = Image.alpha_composite(photo, overlay)
        draw = ImageDraw.Draw(photo)

        bottom = int(size[1] * 0.68)
        draw.rectangle((0, bottom, size[0], size[1]), fill=(18, 25, 21, 220))
        draw.text((size[0] * 0.08, bottom + 45), bidi("NOVA • " + str(index + 1)), font=small, fill=(214, 235, 175, 255))

        text = str(scene.get("text", ""))
        max_width = int(size[0] * 0.84)
        words = text.split()
        lines = []
        line = ""
        for word in words:
            trial = f"{line} {word}".strip()
            if draw.textbbox((0, 0), trial, font=regular)[2] > max_width and line:
                lines.append(line)
                line = word
            else:
                line = trial
        if line:
            lines.append(line)

        y = bottom + 110
        for line in lines[:3]:
            rendered_line = bidi(line)
            bbox = draw.textbbox((0, 0), rendered_line, font=regular)
            x = (size[0] - (bbox[2] - bbox[0])) // 2
            draw.text((x, y), rendered_line, font=regular, fill=(255, 255, 255, 255))
            y += 68

        path = OUTPUT / f"scene-{index + 1:02d}.jpg"
        photo.convert("RGB").save(path, quality=92)
        image_paths.append(path)

    return image_paths


def create_voice(project, result):
    voice_path = OUTPUT / "voice.mp3"
    text = result.get("voice_over") or project["idea"]
    if not text:
        text = "مرحبًا بكم في NOVA."

    try:
        import asyncio
        import edge_tts

        async def synthesize():
            communicate = edge_tts.Communicate(text[:800], "ar-SA-ZariyahNeural")
            await communicate.save(str(voice_path))

        asyncio.run(synthesize())
        if voice_path.exists() and voice_path.stat().st_size > 1000:
            return voice_path
    except Exception as error:
        print(f"Free neural Arabic TTS failed: {error}", file=sys.stderr)

    try:
        wav_path = OUTPUT / "voice.wav"
        subprocess.run(
            ["espeak-ng", "-v", "ar", "-s", "150", "-w", str(wav_path), text[:800]],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(wav_path), "-ar", "48000", "-ac", "1", str(voice_path)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        wav_path.unlink(missing_ok=True)
        return voice_path
    except Exception as error:
        print(f"Local Arabic TTS failed: {error}", file=sys.stderr)

    try:
        from gtts import gTTS
        speech = gTTS(text=text[:800], lang="ar")
        speech.save(str(voice_path))
        return voice_path
    except Exception as error:
        print(f"Free Arabic TTS failed: {error}", file=sys.stderr)

    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "lavfi",
                "-i", f"sine=frequency=220:duration={project['duration']}",
                "-f", "lavfi",
                "-i", f"sine=frequency=330:duration={project['duration']}",
                "-filter_complex",
                "[0:a][1:a]amix=inputs=2:duration=first:dropout_transition=2,volume=0.12[a]",
                "-map", "[a]", "-c:a", "aac", str(voice_path),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return voice_path
    except Exception as error:
        print(f"Emergency audio fallback failed: {error}", file=sys.stderr)
        return None


def run_ffmpeg(project, image_paths, voice_path):
    duration = project["duration"]
    scene_duration = duration / len(image_paths)
    video_path = OUTPUT / "nova-video.mp4"

    inputs = []
    filter_parts = []
    for index, path in enumerate(image_paths):
        inputs += ["-loop", "1", "-t", f"{scene_duration:.3f}", "-i", str(path)]

    for index in range(len(image_paths)):
        scale = "1280:720" if project["size"] == "16:9" else ("1080:1080" if project["size"] == "1:1" else "720:1280")
        zoom_size = scale.replace(":", "x")
        filter_parts.append(
            f"[{index}:v]scale={scale}:force_original_aspect_ratio=increase,"
            f"crop={scale},setsar=1,"
            f"zoompan=z='min(zoom+0.0008,1.12)':d={int(scene_duration * 24)}:s={zoom_size}:fps=24,"
            f"fade=t=in:st=0:d=0.35,fade=t=out:st={max(scene_duration - 0.35, 0):.3f}:d=0.35[v{index}]"
        )

    concat_inputs = "".join(f"[v{i}]" for i in range(len(image_paths)))
    filter_complex = ";".join(filter_parts) + f";{concat_inputs}concat=n={len(image_paths)}:v=1:a=0[v]"

    command = ["ffmpeg", "-y", *inputs]
    audio_input_index = None
    if voice_path and voice_path.exists():
        audio_input_index = len(image_paths)
        command += ["-stream_loop", "-1", "-i", str(voice_path)]
    command += [
        "-filter_complex",
        filter_complex,
        "-map",
        "[v]",
        "-r",
        "24",
        "-pix_fmt",
        "yuv420p",
    ]
    if audio_input_index is not None:
        command += [
            "-map",
            f"{audio_input_index}:a",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=11",
        ]
    command += ["-c:v", "libx264", "-movflags", "+faststart", "-t", str(duration), str(video_path)]
    subprocess.run(command, check=True)
    return video_path


def main():
    project = parse_issue()
    result = ask_github_models(project)
    scenes = result.get("scenes", [])[:6]
    if not scenes:
        scenes = [{"text": project["idea"], "image_prompt": project["idea"]}]

    image_paths = generate_images(project, scenes)
    voice_path = create_voice(project, result)
    video_path = run_ffmpeg(project, image_paths, voice_path)

    summary = {
        "title": result.get("title", project["title"]),
        "voice_over": result.get("voice_over", project["idea"]),
        "scene_count": len(scenes),
        "video": str(video_path),
    }
    (OUTPUT / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
