import os
import base64
from PIL import Image # 需要安装: pip install pillow
import io

# =================配置区=================
IMAGE_FOLDER = 'raw_photos'  # 把你的原始照片放在这个文件夹里
OUTPUT_FILE = 'assets.js'    #生成的js文件名
MAX_SIZE = (128, 128)        # 限制图片大小，防止文件过大卡顿
# =======================================

def image_to_base64(path):
    try:
        with Image.open(path) as img:
            # 1. 强制转换为RGB (防止PNG透明通道报错)
            img = img.convert('RGB')
            
            # 2. 缩小图片 (非常重要！否则网页会卡死)
            img.thumbnail(MAX_SIZE)
            
            # 3. 转为字节流
            buffered = io.BytesIO()
            img.save(buffered, format="JPEG", quality=80)
            
            # 4. 转Base64
            img_str = base64.b64encode(buffered.getvalue()).decode('utf-8')
            return f"data:image/jpeg;base64,{img_str}"
    except Exception as e:
        print(f"❌ 处理失败 {path}: {e}")
        return None

def main():
    if not os.path.exists(IMAGE_FOLDER):
        os.makedirs(IMAGE_FOLDER)
        print(f"📁 已创建文件夹 '{IMAGE_FOLDER}'，请把照片放进去后重新运行脚本！")
        return

    print(f"🔍 正在扫描 '{IMAGE_FOLDER}'...")
    
    encoded_images = []
    files = [f for f in os.listdir(IMAGE_FOLDER) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))]
    
    if not files:
        print("⚠️ 文件夹里没有图片！")
        return

    for filename in files:
        path = os.path.join(IMAGE_FOLDER, filename)
        b64 = image_to_base64(path)
        if b64:
            encoded_images.append(b64)
            print(f"✅ 已打包: {filename}")

    # 生成 JS 文件内容
    js_content = f"// 这是一个自动生成的文件，不要手动修改\n"
    js_content += f"export const photoData = [\n"
    for img_data in encoded_images:
        js_content += f'    "{img_data}",\n'
    js_content += f"];\n"

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        f.write(js_content)

    print(f"\n🎉 成功！已将 {len(encoded_images)} 张照片打包进 '{OUTPUT_FILE}'")

if __name__ == '__main__':
    main()