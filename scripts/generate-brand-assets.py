#!/usr/bin/env python3
"""
Generate comprehensive brand assets for SakhiNidhi Web and Mobile clients.
Uses Python Pillow (PIL) to generate all icons, splash screens, social cards, and Android mipmaps.
"""

import os
from PIL import Image, ImageDraw

def generate_assets():
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    master_path = os.path.join(root, 'mobile', 'assets', 'icon.png')
    if not os.path.exists(master_path):
        master_path = os.path.join(root, 'public', 'logo.png')

    print(f"Loading master emblem from: {master_path}")
    source_img = Image.open(master_path).convert('RGBA')

    # Detect circle boundary inside source_img or crop known circle bounds
    # In mobile/assets/icon.png: left: 77, top: 78, right: 948, bottom: 949
    if source_img.size == (1024, 1024):
        cropped = source_img.crop((77, 78, 949, 949))  # 872x871 circle
    else:
        cropped = source_img

    # Resize to 1024x1024 with high-quality Lanczos resampling
    emblem_raw = cropped.resize((1024, 1024), Image.Resampling.LANCZOS)

    # 1. Create smooth 4x supersampled anti-aliased circular mask
    mask_large = Image.new('L', (4096, 4096), 0)
    draw_large = ImageDraw.Draw(mask_large)
    draw_large.ellipse((0, 0, 4095, 4095), fill=255)
    circle_mask = mask_large.resize((1024, 1024), Image.Resampling.LANCZOS)

    # Pristine 1024x1024 circular emblem with transparent corners
    emblem_1024 = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    emblem_1024.paste(emblem_raw, (0, 0), mask=circle_mask)

    # 2. Web Assets (public/ and public/icons/)
    public_dir = os.path.join(root, 'public')
    icons_dir = os.path.join(public_dir, 'icons')
    os.makedirs(icons_dir, exist_ok=True)

    print("Generating Web PNG icons...")
    # Public logo and icons
    emblem_1024.resize((512, 512), Image.Resampling.LANCZOS).save(os.path.join(public_dir, 'logo.png'), 'PNG')
    emblem_1024.resize((48, 48), Image.Resampling.LANCZOS).save(os.path.join(public_dir, 'favicon.png'), 'PNG')
    emblem_1024.resize((16, 16), Image.Resampling.LANCZOS).save(os.path.join(icons_dir, 'icon-16.png'), 'PNG')
    emblem_1024.resize((32, 32), Image.Resampling.LANCZOS).save(os.path.join(icons_dir, 'icon-32.png'), 'PNG')
    emblem_1024.resize((192, 192), Image.Resampling.LANCZOS).save(os.path.join(icons_dir, 'icon-192.png'), 'PNG')
    emblem_1024.resize((512, 512), Image.Resampling.LANCZOS).save(os.path.join(icons_dir, 'icon-512.png'), 'PNG')

    # Apple Touch Icon (180x180 on crisp white background)
    apple = Image.new('RGBA', (180, 180), (255, 255, 255, 255))
    emb_164 = emblem_1024.resize((164, 164), Image.Resampling.LANCZOS)
    apple.paste(emb_164, (8, 8), mask=emb_164)
    apple.convert('RGB').save(os.path.join(public_dir, 'apple-touch-icon.png'), 'PNG')

    # Multi-resolution Favicon.ico
    fav_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64)]
    fav_frames = [emblem_1024.resize(sz, Image.Resampling.LANCZOS) for sz in fav_sizes]
    fav_frames[0].save(
        os.path.join(public_dir, 'favicon.ico'),
        format='ICO',
        sizes=fav_sizes,
        append_images=fav_frames[1:]
    )

    # 3. Social Media Cards (OG & Twitter)
    print("Generating OpenGraph & Twitter preview cards...")
    for width, height, filename in [
        (1200, 630, 'og-image.png'),
        (1200, 600, 'twitter-image.png')
    ]:
        card = Image.new('RGB', (width, height), color='#165A3E')
        card_draw = ImageDraw.Draw(card)

        # Subtle gold decorative glow circle
        glow_rad = 220
        center_x = 240
        center_y = height // 2
        card_draw.ellipse(
            (center_x - glow_rad, center_y - glow_rad, center_x + glow_rad, center_y + glow_rad),
            fill='#1B6B4A',
            outline='#E8892B',
            width=3
        )

        # Paste circular emblem
        emblem_card = emblem_1024.resize((380, 380), Image.Resampling.LANCZOS)
        card.paste(emblem_card, (center_x - 190, center_y - 190), mask=emblem_card)

        # Decorative vertical separator bar
        bar_x = 480
        card_draw.line([(bar_x, 140), (bar_x, height - 140)], fill='#E8892B', width=3)

        # Text elements on right side
        # Primary Title
        card_draw.text((520, height // 2 - 110), "SakhiNidhi", fill='#FFFFFF')
        card_draw.text((520, height // 2 - 40), "सखीनिधि - ग्रामीण डिजिटल बहीखाता", fill='#E8892B')
        card_draw.text((520, height // 2 + 30), "Offline-First Voice Accounting & CKYC for Women SHGs", fill='#F8FAFC')
        card_draw.text((520, height // 2 + 80), "Empowering Rural Self-Help Groups • 100% Free & Open", fill='#94A3B8')

        card.save(os.path.join(public_dir, filename), 'PNG', quality=95)

    # 4. Mobile Assets (mobile/assets/)
    print("Generating Mobile assets (icon, adaptive-icon, splash-icon)...")
    mobile_assets_dir = os.path.join(root, 'mobile', 'assets')
    os.makedirs(mobile_assets_dir, exist_ok=True)

    # mobile/assets/icon.png (1024x1024 RGB on clean background)
    mob_icon = Image.new('RGB', (1024, 1024), (255, 255, 255))
    mob_emb = emblem_1024.resize((920, 920), Image.Resampling.LANCZOS)
    mob_icon.paste(mob_emb, (52, 52), mask=mob_emb)
    mob_icon.save(os.path.join(mobile_assets_dir, 'icon.png'), 'PNG')

    # mobile/assets/adaptive-icon.png (1024x1024 RGBA with 640px emblem in safe zone)
    fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    fg_emb = emblem_1024.resize((640, 640), Image.Resampling.LANCZOS)
    fg.paste(fg_emb, ((1024 - 640) // 2, (1024 - 640) // 2), mask=fg_emb)
    fg.save(os.path.join(mobile_assets_dir, 'adaptive-icon.png'), 'PNG')

    # mobile/assets/splash-icon.png (512x512 RGBA)
    emblem_1024.resize((512, 512), Image.Resampling.LANCZOS).save(
        os.path.join(mobile_assets_dir, 'splash-icon.png'), 'PNG'
    )

    # 5. Android Mipmaps in android/app/src/main/res/
    res_base = os.path.join(root, 'android', 'app', 'src', 'main', 'res')
    if os.path.exists(res_base):
        print("Generating Android mipmap launcher icons...")
        densities = {
            'mdpi': (48, 108),
            'hdpi': (72, 162),
            'xhdpi': (96, 216),
            'xxhdpi': (144, 324),
            'xxxhdpi': (192, 432),
        }
        for density, (icon_sz, fg_sz) in densities.items():
            folder = os.path.join(res_base, f'mipmap-{density}')
            os.makedirs(folder, exist_ok=True)

            # ic_launcher.png (standard square/round icon)
            icon_sq = Image.new('RGBA', (icon_sz, icon_sz), (0, 0, 0, 0))
            emb_sq = emblem_1024.resize((icon_sz, icon_sz), Image.Resampling.LANCZOS)
            icon_sq.paste(emb_sq, (0, 0), mask=emb_sq)
            icon_sq.save(os.path.join(folder, 'ic_launcher.png'), 'PNG')

            # ic_launcher_round.png
            icon_sq.save(os.path.join(folder, 'ic_launcher_round.png'), 'PNG')

            # ic_launcher_foreground.png (emblem in 66% safe zone of fg_sz)
            fg_android = Image.new('RGBA', (fg_sz, fg_sz), (0, 0, 0, 0))
            inner_sz = int(fg_sz * 0.66)
            inner_emb = emblem_1024.resize((inner_sz, inner_sz), Image.Resampling.LANCZOS)
            offset = (fg_sz - inner_sz) // 2
            fg_android.paste(inner_emb, (offset, offset), mask=inner_emb)
            fg_android.save(os.path.join(folder, 'ic_launcher_foreground.png'), 'PNG')

        # Android splash screens (emerald #165A3E background with centered emblem)
        print("Generating Android splash screens...")
        splash_sizes = [
            ('drawable', 480, 320),
            ('drawable-land-hdpi', 800, 480),
            ('drawable-land-mdpi', 480, 320),
            ('drawable-land-xhdpi', 1280, 720),
            ('drawable-land-xxhdpi', 1600, 960),
            ('drawable-land-xxxhdpi', 1920, 1280),
            ('drawable-port-hdpi', 480, 800),
            ('drawable-port-mdpi', 320, 480),
            ('drawable-port-xhdpi', 720, 1280),
            ('drawable-port-xxhdpi', 960, 1600),
            ('drawable-port-xxxhdpi', 1280, 1920),
        ]
        for folder_name, sw, sh in splash_sizes:
            folder = os.path.join(res_base, folder_name)
            os.makedirs(folder, exist_ok=True)
            sp = Image.new('RGB', (sw, sh), color='#165A3E')
            emblem_dim = min(int(min(sw, sh) * 0.55), 480)
            emb = emblem_1024.resize((emblem_dim, emblem_dim), Image.Resampling.LANCZOS)
            sp.paste(emb, ((sw - emblem_dim) // 2, (sh - emblem_dim) // 2), mask=emb)
            sp.save(os.path.join(folder, 'splash.png'), 'PNG')

    print("All brand assets successfully generated!")

if __name__ == '__main__':
    generate_assets()
