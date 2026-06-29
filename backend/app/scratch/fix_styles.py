import re

def fix_duplicate_styles():
    path = 'd:/project/Email_AI/frontend/src/Dashboard.jsx'
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    # Pattern to match style={{...}} followed by style={{...}}
    # Specifically we inserted: style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    pattern = r"style=\{\{\s*display:\s*'flex',\s*alignItems:\s*'center',\s*justifyContent:\s*'center'\s*\}\}\s*style=\{\{"
    replacement = r"style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', "
    
    new_content = re.sub(pattern, replacement, content)

    # There's also one where title is in between:
    # style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="AI Summary & Smart Reply" style={{
    pattern2 = r"style=\{\{\s*display:\s*'flex',\s*alignItems:\s*'center',\s*justifyContent:\s*'center'\s*\}\}\s*title=\"([^\"]+)\"\s*style=\{\{"
    replacement2 = r"title=\"\1\" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', "
    new_content = re.sub(pattern2, replacement2, new_content)
    
    # And one more: title="Guide Assistant"
    
    with open(path, 'w', encoding='utf-8') as f:
        f.write(new_content)
    print("Fixed duplicate styles")

if __name__ == "__main__":
    fix_duplicate_styles()
