"""文字转语音服务：基于 Windows SAPI（离线条，无需联网/额外依赖）。
通过 win32com 动态派发（late binding）调用 SAPI.SpVoice / SAPI.SpFileStream，
避免本机 gen_py 早期绑定包装器损坏导致的“找不到成员”问题。
"""
import os
import io
import tempfile

import pythoncom
import win32com.client.dynamic as dyn


def get_voices():
    """返回本机可用的 SAPI 语音列表：[{id, name, lang}]"""
    # Flask 在工作线程中处理请求，需在本线程初始化 COM，否则报 CO_E_NOTINITIALIZED
    pythoncom.CoInitialize()
    try:
        speaker = dyn.Dispatch("SAPI.SpVoice")
        tokens = speaker.GetVoices()
        voices = []
        for i in range(tokens.Count):
            t = tokens.Item(i)
            try:
                lang = t.GetAttribute("Language")
            except Exception:
                lang = ""
            voices.append({
                "id": i,
                "name": t.GetDescription(),
                "lang": lang,
            })
        return voices
    finally:
        pythoncom.CoUninitialize()


def _sapi_rate(rate):
    # 前端 rate 范围 0.5~2（倍率），SAPI Rate 为 -10~10
    return max(-10, min(10, round((float(rate) - 1) * 10)))


def synthesize(text, voice_id=0, rate=1.0, volume=0.8):
    """合成语音，返回 WAV 格式 bytes。"""
    if not text or not text.strip():
        raise ValueError("文字内容为空")

    # Flask 在工作线程中处理请求，需在本线程初始化 COM，否则报 CO_E_NOTINITIALIZED
    pythoncom.CoInitialize()
    tmp_path = None
    try:
        fd, tmp_path = tempfile.mkstemp(suffix=".wav", prefix="tts_")
        os.close(fd)

        stream = dyn.Dispatch("SAPI.SpFileStream")
        stream.Open(tmp_path, 3)  # 3 = SSFMCreateForWrite

        speaker = dyn.Dispatch("SAPI.SpVoice")
        speaker.AudioOutputStream = stream
        speaker.Rate = _sapi_rate(rate)
        speaker.Volume = max(0, min(100, int(float(volume) * 100)))

        tokens = speaker.GetVoices()
        vid = int(voice_id)
        if 0 <= vid < tokens.Count:
            speaker.Voice = tokens.Item(vid)

        speaker.Speak(text)
        speaker.WaitUntilDone(60000)
        stream.Close()

        with open(tmp_path, "rb") as f:
            data = f.read()
        return data
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass
        pythoncom.CoUninitialize()
