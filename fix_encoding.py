import sys
sys.stdout.write('Fixing admin.js...\n')

with open('admin.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the corrupted patterns
content = content.replace('â˜€️', '✓')
content = content.replace('ðŸŒ™', '🌙')
content = content.replace('ðŸŽ¨', '👑')
content = content.replace('ðŸŽ‰', '🎉')
content = content.replace('ðŸ”¥', '🔥')
content = content.replace('ðŸ”•', '⚪')
content = content.replace('ðŸ””', '🔔')
content = content.replace('ðŸ”', '🔍')
content = content.replace('ðŸ“¦', '📦')
content = content.replace('ðŸ’‘', '🎁')
content = content.replace('ðŸŽ¯', '📍')
content = content.replace('ðŸ·', '🔔')
content = content.replace('â“�', '➡️')
content = content.replace('â˜€', '✓')

with open('admin.js', 'w', encoding='utf-8') as f:
    f.write(content)
print('admin.js fixed successfully')
