#!/usr/bin/env python3
"""
Script to fix UTF-8 encoding issues in JavaScript files.
- Converts files to UTF-8 without BOM
- Replaces corrupted emojis with proper Unicode characters
"""

import os
import re
from pathlib import Path

# Corrupted emoji patterns and their correct replacements
EMOJI_FIXES = {
    # app.js emojis
    'ðŸ\"¥': '🔥',      # Fire (New Drop)
    'ðŸ\"•': '⚪',      # White Circle (Push disabled)
    'ðŸ\"”': '🔔',      # Bell (Push granted)
    'ðŸ\"': '🔍',      # Magnifying Glass (Search)
    'ðŸ“¦': '📦',      # Box (Search result)
    'ðŸŽ‰': '🎉',      # Party Popper (Confirmation)
    'ðŸŒ™': '🌙',      # Moon (Dark Mode)
    'ðŸ·': '🔔',      # Bell (Discount)
    'ðŸ’‘': '🎁',      # Wrapped Gift (Free Shipping)
    'ðŸŽ¯': '📍',      # Map Marker (Tracker)
    'ðŸ"§': '✓',       # Check mark variations
    'â˜€': '✓',        # Check mark
    'â“�': '➡️',       # Right arrow
    'âš ': '✔️',       # Check mark with check
    # admin.js emojis
    'â˜€️': '✓',       # Check mark with emphasis
    'ðŸŽ': '🎁',      # Wrapped gift
}

def fix_utf8_bom(file_path):
    """Convert file to UTF-8 without BOM"""
    try:
        # Read file as binary
        with open(file_path, 'rb') as f:
            raw_data = f.read()

        # Remove UTF-8 BOM if present (0xEFBBBF)
        if raw_data.startswith(b'\xef\xbb\xbf'):
            raw_data = raw_data[3:]
            print(f"✓ Removed UTF-8 BOM from {file_path}")

        # Write back without BOM
        with open(file_path, 'wb') as f:
            f.write(raw_data)

        return True
    except Exception as e:
        print(f"✗ Error fixing UTF-8 BOM in {file_path}: {e}")
        return False

def fix_corrupted_emojis(file_path):
    """Replace corrupted emojis with correct Unicode"""
    try:
        # Read file as text with UTF-8 encoding
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()

        # Count before and after fixes
        before_fixes = 0
        for corrupted in EMOJI_FIXES.keys():
            before_fixes += content.count(corrupted)

        # Apply all emoji fixes
        for corrupted, correct in EMOJI_FIXES.items():
            content = content.replace(corrupted, correct)

        # Count after fixes
        after_fixes = 0
        for corrupted in EMOJI_FIXES.keys():
            after_fixes += content.count(corrupted)

        # Write back
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(content)

        if before_fixes > 0:
            print(f"✓ Fixed {before_fixes} corrupted emojis in {file_path}")
        return True
    except Exception as e:
        print(f"✗ Error fixing emojis in {file_path}: {e}")
        return False

def verify_file(file_path):
    """Verify that the file has proper UTF-8 encoding and no corrupted emojis"""
    try:
        # Read file as binary
        with open(file_path, 'rb') as f:
            raw_data = f.read()

        # Check for BOM
        if raw_data.startswith(b'\xef\xbb\xbf'):
            print(f"✗ {file_path} still has UTF-8 BOM")
            return False

        # Try to decode as UTF-8
        text = raw_data.decode('utf-8')

        # Check for remaining corrupted emojis
        remaining = []
        for corrupted in EMOJI_FIXES.keys():
            if corrupted in text:
                remaining.append(corrupted)

        if remaining:
            print(f"✗ {file_path} still has corrupted emojis: {remaining}")
            return False
        else:
            print(f"✓ {file_path} looks good - UTF-8 without BOM and all emojis fixed")
            return True
    except UnicodeDecodeError as e:
        print(f"✗ {file_path} is not valid UTF-8: {e}")
        return False
    except Exception as e:
        print(f"✗ Error verifying {file_path}: {e}")
        return False

def main():
    # Define project root
    project_root = Path(__file__).parent

    # Files to process
    files_to_fix = [
        project_root / 'app.js',
        project_root / 'admin.js',
    ]

    print("Starting UTF-8 encoding fix process...")
    print("=" * 60)

    # Fix UTF-8 BOM in all files
    print("\nStep 1: Removing UTF-8 BOM")
    bom_fixed = []
    for file_path in files_to_fix:
        if file_path.exists():
            if fix_utf8_bom(str(file_path)):
                bom_fixed.append(file_path)
        else:
            print(f"✗ File not found: {file_path}")

    # Fix corrupted emojis in all files
    print("\nStep 2: Fixing corrupted emojis")
    emoji_fixed = []
    for file_path in files_to_fix:
        if file_path.exists():
            if fix_corrupted_emojis(str(file_path)):
                emoji_fixed.append(file_path)

    # Verify all files
    print("\nStep 3: Verifying files")
    verified = []
    for file_path in files_to_fix:
        if file_path.exists():
            if verify_file(str(file_path)):
                verified.append(file_path)

    # Summary
    print("\n" + "=" * 60)
    print("SUMMARY:")
    print(f"Files with BOM fixed: {len(bom_fixed)}")
    print(f"Files with emojis fixed: {len(emoji_fixed)}")
    print(f"Files successfully verified: {len(verified)}")

    if len(verified) == len(files_to_fix):
        print("\n✓ All files have been successfully fixed!")
        print("All corrupted emojis have been replaced with proper Unicode characters.")
        print("Files are now UTF-8 without BOM.")
        return 0
    else:
        print(f"\n✗ Some files still have issues. {len(files_to_fix) - len(verified)} files need attention.")
        return 1

if __name__ == '__main__':
    exit(main())
