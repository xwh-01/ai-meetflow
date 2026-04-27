import requests
import json
import time
import base64

# ====================== 【核心配置】 ======================
APP_ID = "7730413658"
ACCESS_TOKEN = "vS4Xev_hki0ysQbaUdAe_WhgFODEcT8M"
UID = "test_user"
AUDIO_FILE_PATH = r"D:\desk top\softwarecompare\test\input.mp3"
CLUSTER_ID = "volc_auc_meeting"
# ==========================================================

# 官方标准接口
submit_url = "https://openspeech.bytedance.com/api/v1/auc/submit"
query_url = "https://openspeech.bytedance.com/api/v1/auc/query"

# 鉴权请求头（唯一正确的鉴权方式）
headers = {
    "X-Api-App-Key": APP_ID,
    "X-Api-Access-Key": ACCESS_TOKEN,
    "X-Api-Cluster-Id": CLUSTER_ID,
    "Content-Type": "application/json"
}

# 1. 读取音频
print("✅ 正在读取音频文件...")
try:
    with open(AUDIO_FILE_PATH, "rb") as f:
        audio_base64 = base64.b64encode(f.read()).decode("utf-8")
except Exception as e:
    print(f"❌ 文件读取失败: {e}")
    exit()

# 2. 提交任务（✅ 删掉了错误的 appkey 和 token 参数！）
submit_body = {
    "audio": audio_base64,
    "format": "mp3",
    "uid": UID,
    "speaker_count": 0,
    "enable_punctuation": True,
    "enable_itn": True,
    "enable_speaker_diarization": True
}

print("✅ 正在提交识别任务...")
submit_resp = requests.post(submit_url, headers=headers, data=json.dumps(submit_body))

if submit_resp.status_code != 200:
    print(f"❌ 任务提交失败: {submit_resp.text}")
    exit()

submit_result = submit_resp.json()
task_id = submit_result["data"]["task_id"]
print(f"✅ 任务提交成功，任务ID: {task_id}")

# 3. 查询结果
print("⌛ 正在识别中，请稍候...")
while True:
    query_resp = requests.get(query_url, headers=headers, params={"task_id": task_id})
    query_result = query_resp.json()
    
    status = query_result["data"]["status"]
    if status == "success":
        full_text = query_result["data"]["result"]["text"]
        print("\n======================================")
        print("🎯 MP3转文字完成！")
        print("======================================")
        print(full_text)
        
        # 保存文本
        with open("result.txt", "w", encoding="utf-8") as f:
            f.write(full_text)
        print("\n📄 文本已保存到 result.txt")
        break
    elif status == "failed":
        print(f"❌ 识别失败: {query_result['data']['message']}")
        break
    
    print(f"⏳ 处理中...")
    time.sleep(3)