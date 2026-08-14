
import datetime
import glob
import os
import time
import zipfile
from flask import Flask, jsonify, request
from flask_cors import CORS
import json

from services.file_shared import list_shared_files, open_shared_file, download_shared_file

from services.lan_scanner import scan_lan
from services.uninstaller import (
    list_installed_apps as _list_apps,
    run_uninstall as _run_uninstall,
    scan_leftovers as _scan_leftovers,
    remove_leftovers as _remove_leftovers,
)
import requests
from services.utils import import_class_from_file, create_progress_task
from services.sseServices import download_images_op, convert_image_op
from services.sseServices import optimize_pc_op
from services.sseServices import compress_excel_op
from services.sseServices import compress_pdf_op
from services.sseServices import pdf_to_images_op, compress_image_op, pdf_to_scan_op, pdf_scan_preview_op
from services.sshService import list_sessions_for_api, save_session_record, delete_session, start_ssh_ws_server
from services.db_conn_store import load_all, save, delete, get_by_id
from services.db_service import (available_drivers, test_connection, list_databases,
                                 list_objects, list_columns, execute_sql, read_table,
                                 get_primary_key, save_row, delete_row, import_rows,
                                 generate_ddl, run_script)
from services.ttsService import get_voices, synthesize
import xlwings as xw
from PIL import Image, ImageDraw, ImageFont
import pandas as pd
import re
import logging
from openpyxl import load_workbook
from pathlib import Path
import psutil
import platform
import socket


app = Flask(__name__)
CORS(app)


# 执行本地类
@app.route('/api/start-py/${py_name}', methods=['GET'])
def clean_garbage_route():
    Run = import_class_from_file(r'/backend/${py_name}.py', 'Run')
    current_widget = Run()
    current_widget.star({"key": 'value'})





# 通用 HTTP 代理转发：由后端发起请求，绕开浏览器跨域(CORS)限制
@app.route('/api/rtools/http-proxy', methods=['POST'])
def rtools_http_proxy():
    data = request.get_json(silent=True) or {}
    target_url = (data.get('url') or '').strip()
    if not target_url:
        return jsonify({'success': False, 'message': '缺少 url 参数'})

    method = (data.get('method') or 'GET').upper()
    if method not in ('GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'):
        return jsonify({'success': False, 'message': f'不支持的方法: {method}'})

    # 仅允许 http/https
    if not target_url.lower().startswith(('http://', 'https://')):
        return jsonify({'success': False, 'message': 'url 必须为 http:// 或 https:// 开头'})

    # 组装请求头（过滤空 key）
    headers = {}
    for h in (data.get('headers') or []):
        k = (h.get('key') if isinstance(h, dict) else None)
        v = (h.get('value') if isinstance(h, dict) else None)
        if k and str(k).strip():
            headers[str(k).strip()] = v if v is not None else ''

    raw_body = data.get('body')
    req_body = None
    if method != 'GET' and method != 'HEAD' and raw_body not in (None, ''):
        req_body = raw_body

    timeout = int(data.get('timeout', 30))
    if timeout < 1 or timeout > 120:
        timeout = 30

    try:
        t0 = time.time()
        # 后端转发，不带浏览器 UA 时部分站点会拒绝，这里兜底一个常见 UA
        fwd_headers = dict(headers)
        if not any(k.lower() == 'user-agent' for k in fwd_headers):
            fwd_headers['User-Agent'] = (
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                'AppleWebKit/537.36 (KHTML, like Gecko) '
                'Chrome/120.0 Safari/537.36'
            )
        resp = requests.request(
            method,
            target_url,
            headers=fwd_headers,
            data=req_body,
            timeout=timeout,
            allow_redirects=True,
        )
        elapsed_ms = int((time.time() - t0) * 1000)

        # 文本化响应体（超大响应截断，避免内存/传输爆炸）
        MAX_LEN = 4 * 1024 * 1024  # 4MB
        text = resp.text
        truncated = False
        if len(text) > MAX_LEN:
            text = text[:MAX_LEN]
            truncated = True

        resp_headers = {k: v for k, v in resp.headers.items()}

        return jsonify({
            'success': True,
            'status': resp.status_code,
            'statusText': resp.reason or '',
            'timeMs': elapsed_ms,
            'headers': resp_headers,
            'body': text,
            'size': len(resp.content),
            'truncated': truncated,
        })
    except requests.exceptions.Timeout:
        return jsonify({'success': False, 'message': f'请求超时（>{timeout}s）'})
    except requests.exceptions.ConnectionError as e:
        return jsonify({'success': False, 'message': f'连接失败: {str(e)}'})
    except requests.exceptions.RequestException as e:
        return jsonify({'success': False, 'message': f'请求异常: {str(e)}'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'转发失败: {str(e)}'})





# 扫描局域网
@app.route('/api/scan-lan', methods=['POST'])
def scan_lan_api():
    data = request.get_json()
    subnet = data.get("subnet", "").strip()
    if not subnet or not subnet.endswith("."):
        return jsonify({"error": "非法网段格式，应以 xxx.xxx.xxx. 结尾"}), 400
    try:
        result = scan_lan(subnet)
        return result
    except Exception as e:
        return jsonify({"error": f"扫描失败: {str(e)}"}), 500


# 批量下载图片（示例）
@app.route('/api/sse/download-images', methods=['GET', 'POST'])
def api_download_images():
    if request.method == 'POST':
        data = request.get_json()
        urls = data.get("urls", [])
        save_dir = data.get("output_dir", "./downloads")
        prefix = data.get("prefix", "")
    else:
        urls = request.args.get("urls", "")
        urls = urls.split(",") if urls else []
        save_dir = request.args.get("output_dir", "./downloads")
        prefix = request.args.get("prefix", "")

    if not os.path.exists(save_dir):
        os.makedirs(save_dir)

    def op():
        return download_images_op(urls, save_dir, prefix)

    return create_progress_task("下载图片", op)


# Excel 压缩
@app.route('/api/sse/compress-excel', methods=['POST', 'GET'])
def sse_compress_excel():
    if request.method == 'POST':
        data = request.get_json()
        input_file = data.get('input_file')
        output_dir = data.get('output_dir')
        compression_rate = int(data.get('compression_rate', 50))
    else:
        input_file = request.args.get('input_file')
        output_dir = request.args.get('output_dir')
        compression_rate = int(request.args.get('compression_rate', 50))

    def op():
        return compress_excel_op(input_file, output_dir, compression_rate)

    return create_progress_task("Excel压缩", op)


# PDF 压缩
@app.route('/api/sse/compress-pdf', methods=['POST', 'GET'])
def sse_compress_pdf():
    if request.method == 'POST':
        data = request.get_json()
        input_file = data.get('input_file')
        output_dir = data.get('output_dir')
        compression_rate = int(data.get('compression_rate', 50))
    else:
        input_file = request.args.get('input_file')
        output_dir = request.args.get('output_dir')
        compression_rate = int(request.args.get('compression_rate', 50))

    def op():
        return compress_pdf_op(input_file, output_dir, compression_rate)

    return create_progress_task("PDF压缩", op)


# 列出文件夹内所有 PDF 文件
@app.route('/api/tools/list-pdf-files', methods=['GET'])
def list_pdf_files():
    folder = request.args.get('folder', '')
    if not folder or not os.path.isdir(folder):
        return jsonify({'code': 1, 'message': '文件夹不存在', 'files': []})
    exts = ('.pdf',)
    files = []
    for name in os.listdir(folder):
        if name.lower().startswith('~$'):
            continue
        fp = os.path.join(folder, name)
        if os.path.isfile(fp) and name.lower().endswith(exts):
            files.append({
                'name': name,
                'path': fp.replace('\\', '/'),
                'size': os.path.getsize(fp),
            })
    return jsonify({'code': 0, 'files': files})


# PDF 转图片
@app.route('/api/sse/pdf-to-images', methods=['POST', 'GET'])
def sse_pdf_to_images():
    if request.method == 'POST':
        data = request.get_json()
        input_file = data.get('input_file')
        output_dir = data.get('output_dir')
        img_format = data.get('fmt', 'jpg')
        dpi = int(data.get('dpi', 150))
    else:
        input_file = request.args.get('input_file')
        output_dir = request.args.get('output_dir')
        img_format = request.args.get('fmt', 'jpg')
        dpi = int(request.args.get('dpi', 150))

    def op():
        return pdf_to_images_op(input_file, output_dir, img_format, dpi)

    return create_progress_task("PDF转图片", op)


# PDF 转扫描件
@app.route('/api/sse/pdf-to-scan', methods=['POST', 'GET'])
def sse_pdf_to_scan():
    if request.method == 'POST':
        data = request.get_json()
        input_file = data.get('input_file')
        output_dir = data.get('output_dir')
        dpi = int(data.get('dpi', 200))
        color = data.get('color', 'gray')
        brightness = int(data.get('brightness', 50))
        contrast = int(data.get('contrast', 50))
        noise = int(data.get('noise', 25))
        blur = int(data.get('blur', 8))
        rotate = float(data.get('rotate', 0))
        edge = int(data.get('edge', 25))
    else:
        input_file = request.args.get('input_file')
        output_dir = request.args.get('output_dir')
        dpi = int(request.args.get('dpi', 200))
        color = request.args.get('color', 'gray')
        brightness = int(request.args.get('brightness', 50))
        contrast = int(request.args.get('contrast', 50))
        noise = int(request.args.get('noise', 25))
        blur = int(request.args.get('blur', 8))
        rotate = float(request.args.get('rotate', 0))
        edge = int(request.args.get('edge', 25))

    def op():
        return pdf_to_scan_op(input_file, output_dir, dpi, color, brightness,
                              contrast, noise, blur, rotate, edge)

    return create_progress_task("PDF转扫描件", op)


# PDF 扫描件实时预览
@app.route('/api/tools/pdf-scan-preview', methods=['POST'])
def api_pdf_scan_preview():
    try:
        data = request.get_json(silent=True) or {}
        input_file = data.get('input_file')
        dpi = int(data.get('dpi', 200))
        color = data.get('color', 'gray')
        brightness = int(data.get('brightness', 50))
        contrast = int(data.get('contrast', 50))
        noise = int(data.get('noise', 25))
        blur = int(data.get('blur', 8))
        rotate = float(data.get('rotate', 0))
        edge = int(data.get('edge', 25))
        return jsonify(pdf_scan_preview_op(input_file, dpi, color, brightness,
                                           contrast, noise, blur, rotate, edge))
    except Exception as e:
        return jsonify({'code': 1, 'message': f'预览失败: {str(e)}'})


# ===================== SSH 连接记录管理 =====================
@app.route('/api/ssh/sessions', methods=['GET'])
def api_ssh_list_sessions():
    try:
        return jsonify({'code': 0, 'data': list_sessions_for_api()})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'读取连接记录失败: {str(e)}'})


@app.route('/api/ssh/session', methods=['POST'])
def api_ssh_save_session():
    try:
        data = request.get_json(silent=True) or {}
        rec = save_session_record(data)
        return jsonify({'code': 0, 'data': rec})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'保存失败: {str(e)}'})


@app.route('/api/ssh/session/<sid>', methods=['DELETE'])
def api_ssh_delete_session(sid):
    try:
        delete_session(sid)
        return jsonify({'code': 0, 'message': '已删除'})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'删除失败: {str(e)}'})


# 图片批量压缩
@app.route('/api/sse/compress-image', methods=['POST', 'GET'])
def sse_compress_image():
    if request.method == 'POST':
        data = request.get_json()
        input_file = data.get('input_file')
        output_dir = data.get('output_dir')
        quality = int(data.get('quality', 70))
        output_format = data.get('output_format', '')
    else:
        input_file = request.args.get('input_file')
        output_dir = request.args.get('output_dir')
        quality = int(request.args.get('quality', 70))
        output_format = request.args.get('output_format', '')

    def op():
        return compress_image_op(input_file, output_dir, quality, output_format)

    return create_progress_task("图片压缩", op)


# 列出文件夹内所有图片文件
@app.route('/api/tools/list-image-files', methods=['GET'])
def list_image_files():
    folder = request.args.get('folder', '')
    if not folder or not os.path.isdir(folder):
        return jsonify({'code': 1, 'message': '文件夹不存在', 'files': []})
    exts = ('.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif', '.tiff', '.tif')
    files = []
    for name in os.listdir(folder):
        if name.lower().startswith('~$'):
            continue
        fp = os.path.join(folder, name)
        if os.path.isfile(fp) and name.lower().endswith(exts):
            files.append({
                'name': name,
                'path': fp.replace('\\', '/'),
                'size': os.path.getsize(fp),
            })
    return jsonify({'code': 0, 'files': files})


# 列出文件夹内所有 Excel 文件
@app.route('/api/tools/list-excel-files', methods=['GET'])
def list_excel_files():
    folder = request.args.get('folder', '')
    if not folder or not os.path.isdir(folder):
        return jsonify({'code': 1, 'message': '文件夹不存在', 'files': []})
    exts = ('.xlsx', '.xls')
    files = []
    for name in os.listdir(folder):
        if name.lower().startswith('~$'):
            continue
        fp = os.path.join(folder, name)
        if os.path.isfile(fp) and name.lower().endswith(exts):
            files.append({
                'name': name,
                'path': fp.replace('\\', '/'),
                'size': os.path.getsize(fp),
            })
    return jsonify({'code': 0, 'files': files})


# 获取单个文件大小
@app.route('/api/tools/get-file-size', methods=['GET'])
def get_file_size():
    filepath = request.args.get('path', '')
    if not filepath or not os.path.isfile(filepath):
        return jsonify({'code': 1, 'size': None, 'message': '文件不存在'})
    return jsonify({'code': 0, 'size': os.path.getsize(filepath)})


# 图片格式互转
@app.route('/api/sse/convert-image', methods=['POST', 'GET'])
def sse_convert_image():
    if request.method == 'POST':
        data = request.get_json()
        input_dir = data.get('input_dir')
        output_dir = data.get('output_dir')
        input_format = data.get('input_format')
        output_format = data.get('output_format')
    else:
        input_dir = request.args.get('input_dir')
        output_dir = request.args.get('output_dir')
        input_format = request.args.get('input_format')
        output_format = request.args.get('output_format')

    def op():
        return convert_image_op(input_dir, output_dir, input_format, output_format)

    return create_progress_task("图片格式互转", op)


# ===================== 规范化的一键修复类 SSE 接口 =====================
# 优化电脑、清理系统垃圾
@app.route('/api/sse/fix/pc-optimize', methods=['GET'])
def sse_fix_pc_optimize():
    def op():
        return optimize_pc_op()

    return create_progress_task("电脑优化", op)


# 文件共享：列出文件/文件夹
@app.route('/api/cloud/list-files', methods=['GET'])
def api_cloud_list_files():
    path = request.args.get('path', r'\\192.168.24.77\Share')
    try:
        files = list_shared_files(path)
        return jsonify({'code': 0, 'data': files})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'获取文件列表失败: {str(e)}'})


# 文件共享：打开文件/进入文件夹
@app.route('/api/cloud/open-file', methods=['GET'])
def api_cloud_open_file():
    path = request.args.get('path', r'\\192.168.24.77\Share')
    try:
        result = open_shared_file(path)
        if isinstance(result, list):
            return jsonify({'code': 0, 'data': result})
        else:
            return jsonify(result)
    except Exception as e:
        return jsonify({'code': 1, 'message': f'打开失败: {str(e)}'})


# 文件共享：下载文件
@app.route('/api/cloud/download-file', methods=['GET'])
def api_cloud_download_file():
    path = request.args.get('path')
    if not path:
        return jsonify({'code': 1, 'message': '缺少path参数'})
    try:
        resp = download_shared_file(path)
        if resp is None:
            return jsonify({'code': 1, 'message': '文件不存在'})
        return resp
    except Exception as e:
        return jsonify({'code': 1, 'message': f'下载失败: {str(e)}'})


# ===================== 文字转语音（离线 SAPI） =====================

@app.route('/api/tts/voices', methods=['GET'])
def tts_voices():
    try:
        return jsonify({'success': True, 'data': get_voices()})
    except Exception as e:
        return jsonify({'success': False, 'message': f'获取语音列表失败: {str(e)}'})


@app.route('/api/tts/synthesize', methods=['POST'])
def tts_synthesize():
    try:
        data = request.get_json(silent=True) or {}
        text = data.get('text', '')
        voice_id = int(data.get('voice_id', 0))
        rate = float(data.get('rate', 1.0))
        volume = float(data.get('volume', 0.8))
        if not text.strip():
            return jsonify({'success': False, 'message': '文字内容为空'})
        audio = synthesize(text, voice_id=voice_id, rate=rate, volume=volume)
        from flask import Response
        return Response(audio, mimetype='audio/wav',
                        headers={'Content-Disposition': 'inline; filename="tts.wav"'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'合成失败: {str(e)}'})


# ===================== 在线翻译（多源代理） =====================
# 支持多个翻译源：
#   - mymemory : MyMemory 免费 API（免 Key）
#   - libre    : LibreTranslate 公共实例
#   - local    : 内网自建 LibreTranslate
#   - auto     : MyMemory 优先，失败回退公共 LibreTranslate
# 由后端代理以规避前端 CORS 限制；前端只需调用 /api/translate。
_TRANSLATE_TIMEOUT = 8
_LOCAL_LIBRE_URL = "http://192.168.24.6:5001/translate"


def _norm_lang(code: str) -> str:
    """将前端简码适配为 API 所需区域码。"""
    if not code or code == "auto":
        return "auto"
    code = code.lower()
    if code in ("zh", "chinese", "cn"):
        return "zh-CN"
    if code in ("zh-tw", "zh_hk", "tw", "hk"):
        return "zh-TW"
    return code


def _translate_mymemory(text: str, source: str, target: str) -> dict:
    src = "autodetect" if source == "auto" else source
    langpair = f"{src}|{target}"
    url = "https://api.mymemory.translated.net/get"
    resp = requests.get(
        url,
        params={"q": text, "langpair": langpair},
        timeout=_TRANSLATE_TIMEOUT,
    )
    resp.raise_for_status()
    data = resp.json()
    if str(data.get("responseStatus")) != "200":
        raise RuntimeError(data.get("responseDetails") or "MyMemory 翻译失败")
    translated = (data.get("responseData") or {}).get("translatedText")
    if not translated:
        raise RuntimeError("MyMemory 未返回译文")
    detected = None
    matches = data.get("matches") or []
    if source == "auto" and matches:
        src = matches[0].get("source")
        if isinstance(src, str) and src:
            detected = src.split("-")[0]
    return {"translatedText": translated, "provider": "MyMemory", "detectedLang": detected}


def _libre_lang(code: str) -> str:
    """LibreTranslate 使用短码（zh 而非 zh-CN）。"""
    if not code or code == "auto":
        return "auto"
    return code.split("-")[0].split("_")[0].lower()


def _translate_libre_request(url: str, text: str, source: str, target: str) -> str:
    resp = requests.post(
        url,
        json={
            "q": text,
            "source": _libre_lang(source),
            "target": _libre_lang(target),
            "format": "text",
        },
        timeout=_TRANSLATE_TIMEOUT,
    )
    resp.raise_for_status()
    data = resp.json()
    translated = data.get("translatedText")
    if not translated:
        raise RuntimeError(data.get("error") or "未返回译文")
    return translated


def _translate_local(text: str, source: str, target: str) -> dict:
    """内网自建 LibreTranslate 实例。"""
    try:
        translated = _translate_libre_request(_LOCAL_LIBRE_URL, text, source, target)
        return {"translatedText": translated, "provider": "内网LibreTranslate", "detectedLang": None}
    except Exception as e:
        raise RuntimeError(f"内网翻译服务不可用（{_LOCAL_LIBRE_URL}）: {e}")


def _translate_libre(text: str, source: str, target: str) -> dict:
    instances = [
        "https://libretranslate.de/translate",
        "https://translate.argosopentech.com/translate",
        "https://lt.vern.cc/translate",
        "https://translate.fedilab.app/translate",
    ]
    last_err = None
    for url in instances:
        try:
            translated = _translate_libre_request(url, text, source, target)
            return {"translatedText": translated, "provider": "LibreTranslate", "detectedLang": None}
        except Exception as e:
            last_err = e
            continue
    raise RuntimeError(f"LibreTranslate 公共实例均不可用: {last_err}")


@app.route('/api/translate', methods=['POST'])
def api_translate():
    try:
        payload = request.get_json(silent=True) or {}
        text = (payload.get('q') or payload.get('text') or '').strip()
        if not text:
            return jsonify({'success': False, 'message': '待翻译内容为空'})
        source = _norm_lang(payload.get('source', 'auto') or 'auto')
        target = _norm_lang(payload.get('target', 'zh') or 'zh')
        if target != 'auto' and target == source:
            return jsonify({
                'success': True,
                'data': {'translatedText': text, 'provider': 'none', 'detectedLang': None},
            })
        provider = (payload.get('provider') or 'auto').lower()
        try:
            if provider == 'local':
                result = _translate_local(text, source, target)
            elif provider == 'libre':
                result = _translate_libre(text, source, target)
            elif provider == 'mymemory':
                result = _translate_mymemory(text, source, target)
            else:  # auto：MyMemory 优先，失败回退 LibreTranslate
                try:
                    result = _translate_mymemory(text, source, target)
                except Exception:
                    result = _translate_libre(text, source, target)
        except Exception as e:
            return jsonify({'success': False, 'message': f'翻译失败: {str(e)}'})
        return jsonify({'success': True, 'data': result})
    except Exception as e:
        return jsonify({'success': False, 'message': f'翻译失败: {str(e)}'})


# ===================== 本机电脑配置信息接口 =====================

# 公网 IP 查询：优先国内服务（直连出口），国外 API 在代理/VPN 环境下易返回错误出口 IP
_PUBLIC_IP_SERVICES = [
    ("http://ip.3322.net", "plain"),
    ("http://members.3322.org/dyndns/getip", "plain"),
    ("https://whois.pconline.com.cn/ipJson.jsp?json=true", "json", "ip"),
    ("https://cip.cc", "regex"),
    ("https://myip.ipip.net", "regex"),
    # 兜底（企业代理场景下可能不准）
    ("https://api.ipify.org?format=json", "json", "ip"),
    ("https://ifconfig.me/ip", "plain"),
]

_IP_V4_RE = re.compile(r"\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b")


def _get_local_ip() -> str:
    """获取本机局域网 IPv4（优先默认出口网卡，失败时遍历网卡）。"""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        pass

    try:
        candidates = []
        for name, addrs in psutil.net_if_addrs().items():
            if name.lower().startswith(("lo", "loopback")):
                continue
            stats = psutil.net_if_stats().get(name)
            if stats and not stats.isup:
                continue
            for addr in addrs:
                if addr.family != socket.AF_INET or not addr.address:
                    continue
                ip = addr.address
                if ip.startswith("127."):
                    continue
                candidates.append(ip)
        if candidates:
            # 优先返回常见私网段地址
            for prefix in ("192.168.", "10.", "172."):
                for ip in candidates:
                    if ip.startswith(prefix):
                        return ip
            return candidates[0]
    except Exception:
        pass
    return ""


def _is_valid_ipv4(ip: str) -> bool:
    try:
        socket.inet_aton(ip)
        return True
    except OSError:
        return False


def _is_public_ipv4(ip: str) -> bool:
    """排除私网、回环、链路本地等，只接受真实公网 IPv4。"""
    if not _is_valid_ipv4(ip):
        return False
    parts = tuple(int(x) for x in ip.split("."))
    if parts[0] == 10:
        return False
    if parts[0] == 127:
        return False
    if parts[0] == 192 and parts[1] == 168:
        return False
    if parts[0] == 172 and 16 <= parts[1] <= 31:
        return False
    if parts[0] == 169 and parts[1] == 254:
        return False
    if parts[0] == 0:
        return False
    return True


def _extract_first_public_ipv4(text: str) -> str:
    for match in _IP_V4_RE.finditer(text or ""):
        ip = match.group(1)
        if _is_public_ipv4(ip):
            return ip
    return ""


def _parse_public_ip_response(resp: requests.Response, resp_type: str, json_key: str = "") -> str:
    text = (resp.text or "").strip()
    if resp_type == "plain":
        # 纯文本接口可能带换行
        first_line = text.splitlines()[0].strip() if text else ""
        return first_line if _is_public_ipv4(first_line) else _extract_first_public_ipv4(text)
    if resp_type == "json" and json_key:
        try:
            data = resp.json()
            if isinstance(data, dict):
                ip = str(data.get(json_key, "")).strip()
                if _is_public_ipv4(ip):
                    return ip
        except Exception:
            pass
    if resp_type == "regex":
        return _extract_first_public_ipv4(text)
    return ""


def _get_public_ip() -> str:
    """通过公网 IP 查询服务获取出口 IP，多源依次尝试。"""
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
    for item in _PUBLIC_IP_SERVICES:
        url = item[0]
        resp_type = item[1]
        json_key = item[2] if len(item) > 2 else ""
        try:
            resp = requests.get(url, timeout=8, headers=headers)
            resp.raise_for_status()
            ip = _parse_public_ip_response(resp, resp_type, json_key)
            if ip:
                return ip
        except Exception:
            continue
    return ""


def _get_memory_modules() -> list:
    """采集内存条型号列表（Windows 通过 WMI Win32_PhysicalMemory）。"""
    modules = []
    try:
        import wmi
        c = wmi.WMI()
        for m in c.Win32_PhysicalMemory():
            cap_bytes = int(getattr(m, "Capacity", 0) or 0)
            capacity_gb = round(cap_bytes / (1024 ** 3), 1) if cap_bytes else 0
            manufacturer = (getattr(m, "Manufacturer", "") or "").strip() or "未知"
            part = (getattr(m, "PartNumber", "") or "").strip()
            speed = (getattr(m, "Speed", "") or "").strip()
            model = part or manufacturer
            modules.append({
                "manufacturer": manufacturer,
                "model": model,
                "capacityGb": capacity_gb,
                "speed": speed,
            })
    except Exception:
        modules = []
    return modules


def _get_physical_disks() -> list:
    """采集物理硬盘型号列表（Windows 通过 WMI Win32_DiskDrive）。"""
    disks = []
    try:
        import wmi
        c = wmi.WMI()
        for d in c.Win32_DiskDrive():
            size_bytes = int(getattr(d, "Size", 0) or 0)
            size_gb = round(size_bytes / (1024 ** 3), 1) if size_bytes else 0
            model = (getattr(d, "Model", "") or "").strip() or "未知硬盘"
            media = (getattr(d, "MediaType", "") or "").strip()
            interface = (getattr(d, "InterfaceType", "") or "").strip()
            disks.append({
                "model": model,
                "sizeGb": size_gb,
                "mediaType": media,
                "interfaceType": interface,
            })
    except Exception:
        disks = []
    return disks


def get_local_system_status() -> dict:
    """收集本机 CPU、内存、磁盘等基础配置信息，结构与前端 store 中 systemStatus 对应。"""
    # CPU 信息
    try:
        cpu_usage = psutil.cpu_percent(interval=0.5)
    except Exception:
        cpu_usage = 0
    cpu_cores = psutil.cpu_count(logical=True) or 0
    cpu_model = platform.processor() or ""

    # 内存信息
    try:
        mem = psutil.virtual_memory()
        memory_usage = float(mem.percent)
        memory_total = round(mem.total / (1024 ** 3), 1)  # GB
        memory_free = round(mem.available / (1024 ** 3), 1)  # GB
    except Exception:
        memory_usage = 0.0
        memory_total = 0.0
        memory_free = 0.0

    # 内存条型号（Windows WMI）
    memory_list = _get_memory_modules()
    memory_model = ""
    if memory_list:
        # 取第一条作为代表型号，多条时用 " / " 拼接型号
        models = []
        for m in memory_list:
            label = m["model"]
            if m["capacityGb"]:
                label += f" {m['capacityGb']}GB"
            if m["speed"]:
                label += f" {m['speed']}MHz"
            models.append(label)
        memory_model = " / ".join(models)

    # 物理硬盘型号（Windows WMI）
    disk_list = _get_physical_disks()

    # 磁盘使用情况
    disk_usage_list = []
    try:
        partitions = psutil.disk_partitions(all=False)
        for p in partitions:
            # 过滤掉不可用或 CD-ROM 等
            if 'cdrom' in p.opts.lower():
                continue
            try:
                usage = psutil.disk_usage(p.mountpoint)
                disk_usage_list.append({
                    "mount": p.mountpoint,
                    "usage": float(usage.percent),
                    "total": round(usage.total / (1024 ** 3), 1),
                    "used": round(usage.used / (1024 ** 3), 1),
                })
            except PermissionError:
                continue
            except Exception:
                continue
    except Exception:
        disk_usage_list = []

    system_status = {
        "ip": _get_local_ip(),
        "publicIp": _get_public_ip(),
        "cpuUsage": cpu_usage,
        "cpuModel": cpu_model,
        "cpuCores": cpu_cores,
        "memoryUsage": memory_usage,
        "memoryTotal": memory_total,
        "memoryFree": memory_free,
        # 下列字段通过 WMI 采集（Windows），非 Windows 时为占位空值
        "memoryModel": memory_model,
        "memoryClock": 0,
        "diskModel": disk_list[0]["model"] if disk_list else "",
        "memoryList": memory_list,
        "diskList": disk_list,
        "diskUsage": disk_usage_list,
        "cpuTemp": 0,
        "gpuTemp": 0,
    }

    return system_status


@app.route('/api/pc-info', methods=['GET'])
def api_pc_info():
    """获取本机电脑配置信息，供前端“本电脑配置”卡片展示。"""
    try:
        data = get_local_system_status()
        return jsonify({
            "code": 0,
            "message": "OK",
            "data": data
        })
    except Exception as e:
        return jsonify({
            "code": 1,
            "message": f"获取本机电脑信息失败: {str(e)}"
        })


# ===================== 网络诊断工具：Ping =====================
import subprocess as _subprocess
import platform as _platform

_WINDOWS = _platform.system().lower() == "windows"

@app.route('/api/ping', methods=['POST'])
def api_ping():
    data = request.get_json() or {}
    host = (data.get('host') or '').strip()
    if not host:
        return jsonify({'success': False, 'message': '请输入目标主机/域名/IP'})

    count = int(data.get('count', 4))
    if count < 1 or count > 100:
        count = 4

    # 构建参数
    param_n = '-n' if _WINDOWS else '-c'
    param_w = '-w' if _WINDOWS else '-W'
    timeout_ms = str(int((data.get('timeout', 3) or 3) * 1000)) if _WINDOWS else str(int(data.get('timeout', 3) or 3))
    size = int(data.get('size', 32)) if data.get('size') else 32

    cmd = ['ping', param_n, str(count), param_w, timeout_ms]
    if _WINDOWS:
        cmd += ['-l', str(size), host]
    else:
        cmd += ['-s', str(size), host]

    try:
        result = _subprocess.run(
            cmd,
            capture_output=True, text=True,
            timeout=30,
            creationflags=0x08000000 if _WINDOWS else 0
        )
        stdout = result.stdout or ''
        stderr = result.stderr or ''

        # 解析输出
        stats = {}
        losses = []
        times = []

        if _WINDOWS:
            # 逐行解析统计
            for line in stdout.splitlines():
                # 来自...的回复: 字节=32 时间=1ms TTL=64
                import re as _re
                time_match = _re.search(r'时间[=<](\d+)ms', line)
                if time_match:
                    times.append(int(time_match.group(1)))
                ttl_match = _re.search(r'TTL[=](\d+)', line)
            # 统计信息
            sent_match = _re.search(r'已发送\s*=\s*(\d+)', stdout)
            recv_match = _re.search(r'已接收\s*=\s*(\d+)', stdout)
            loss_match = _re.search(r'丢失\s*=\s*(\d+)\s*\((\d+)%', stdout)
            min_match = _re.search(r'最短\s*=\s*(\d+)ms', stdout)
            max_match = _re.search(r'最长\s*=\s*(\d+)ms', stdout)
            avg_match = _re.search(r'平均\s*=\s*(\d+)ms', stdout)
            if sent_match:
                stats['发送'] = int(sent_match.group(1))
                stats['接收'] = int(recv_match.group(1)) if recv_match else 0
                stats['丢失'] = int(loss_match.group(1)) if loss_match else stats['发送']
                stats['丢包率'] = f"{loss_match.group(2)}%" if loss_match else '100%'
            if min_match:
                stats['最短延迟'] = f"{min_match.group(1)}ms"
                stats['最长延迟'] = f"{max_match.group(1)}ms" if max_match else '--'
                stats['平均延迟'] = f"{avg_match.group(1)}ms" if avg_match else '--'
        else:
            # Linux/Mac 解析
            import re as _re
            for line in stdout.splitlines():
                time_match = _re.search(r'time[=<](\d+\.?\d*)\s*ms', line)
                if time_match:
                    times.append(float(time_match.group(1)))
            stats_match = _re.search(r'(\d+) packets transmitted, (\d+) received, (\d+\.?\d*)% packet loss', stdout)
            if stats_match:
                stats['发送'] = int(stats_match.group(1))
                stats['接收'] = int(stats_match.group(2))
                stats['丢包率'] = f"{stats_match.group(3)}%"
                stats['丢失'] = int(stats_match.group(1)) - int(stats_match.group(2))
            rtt_match = _re.search(r'rtt min/avg/max/mdev = ([\d.]+)/([\d.]+)/([\d.]+)/([\d.]+) ms', stdout)
            if rtt_match:
                stats['最短延迟'] = f"{rtt_match.group(1)}ms"
                stats['平均延迟'] = f"{rtt_match.group(2)}ms"
                stats['最长延迟'] = f"{rtt_match.group(3)}ms"

        return jsonify({
            'success': True,
            'data': {
                'host': host,
                'count': count,
                'times': times,
                'stats': stats,
                'raw': stdout + '\n' + stderr
            }
        })
    except _subprocess.TimeoutExpired:
        return jsonify({'success': False, 'message': 'Ping 超时，请检查网络连接'})
    except FileNotFoundError:
        return jsonify({'success': False, 'message': '系统找不到 ping 命令'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'执行失败: {str(e)}'})


# ===================== 网络诊断工具：Traceroute =====================
@app.route('/api/traceroute', methods=['POST'])
def api_traceroute():
    data = request.get_json() or {}
    host = (data.get('host') or '').strip()
    if not host:
        return jsonify({'success': False, 'message': '请输入目标主机/域名/IP'})

    max_hops = int(data.get('maxHops', 30))
    if max_hops < 1 or max_hops > 64:
        max_hops = 30

    timeout = int(data.get('timeout', 3))
    if timeout < 1:
        timeout = 3

    if _WINDOWS:
        cmd = ['tracert', '-d', '-h', str(max_hops), '-w', str(timeout * 1000), host]
    else:
        cmd = ['traceroute', '-n', '-m', str(max_hops), '-w', str(timeout), host]

    try:
        result = _subprocess.run(
            cmd,
            capture_output=True, text=True,
            timeout=120,
            creationflags=0x08000000 if _WINDOWS else 0
        )
        stdout = result.stdout or ''
        stderr = result.stderr or ''

        # 解析每一跳
        import re as _re
        hops = []
        if _WINDOWS:
            # Windows: "  1    <1 ms    <1 ms    <1 ms  192.168.1.1"
            for line in stdout.splitlines()[4:]:  # 跳过头部
                line = line.strip()
                if not line or line.startswith('跟踪完成') or 'Trace complete' in line:
                    break
                hop_match = _re.match(r'^\s*(\d+)\s+(.+)', line)
                if hop_match:
                    hop_num = int(hop_match.group(1))
                    rest = hop_match.group(2).strip()
                    if '请求超时' in rest or 'Request timed out' in rest or '* * *' in rest:
                        hops.append({'hop': hop_num, 'ip': '*', 'times': [], 'status': 'timeout'})
                    else:
                        # 提取IP和时间
                        ip_match = _re.search(r'\[?(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\]?', rest)
                        times_list = _re.findall(r'(\d+)\s*ms', rest)
                        ip = ip_match.group(1) if ip_match else rest.split()[-1] if rest else '*'
                        hops.append({
                            'hop': hop_num,
                            'ip': ip,
                            'times': [int(t) for t in times_list],
                            'status': 'ok' if times_list else 'timeout'
                        })
        else:
            # Linux/Mac: " 1  192.168.1.1  0.123 ms  0.234 ms  0.345 ms"
            for line in stdout.splitlines():
                line = line.strip()
                if not line:
                    continue
                hop_match = _re.match(r'^\s*(\d+)\s+(.+)', line)
                if hop_match:
                    hop_num = int(hop_match.group(1))
                    rest = hop_match.group(2).strip()
                    if '* * *' in rest:
                        hops.append({'hop': hop_num, 'ip': '*', 'times': [], 'status': 'timeout'})
                    else:
                        ip_match = _re.search(r'(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', rest)
                        times_list = _re.findall(r'([\d.]+)\s*ms', rest)
                        hops.append({
                            'hop': hop_num,
                            'ip': ip_match.group(1) if ip_match else (rest.split()[0] if rest else '*'),
                            'times': [round(float(t), 1) for t in times_list],
                            'status': 'ok' if times_list else 'timeout'
                        })

        return jsonify({
            'success': True,
            'data': {
                'host': host,
                'hops': hops,
                'raw': stdout + '\n' + stderr
            }
        })
    except _subprocess.TimeoutExpired:
        return jsonify({'success': False, 'message': 'Traceroute 超时，请检查网络连接'})
    except FileNotFoundError:
        return jsonify({'success': False, 'message': '系统找不到 tracert/traceroute 命令'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'执行失败: {str(e)}'})


# ===================== 通用 CMD 命令执行 =====================
def _decode_console_output(raw):
    """将控制台输出字节按 UTF-8 → GB18030/GBK 回退解码，避免中文乱码。"""
    if not raw:
        return ''
    for enc in ('utf-8', 'gb18030', 'gbk'):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode('utf-8', errors='replace')


@app.route('/api/cmd/execute', methods=['POST'])
def api_cmd_execute():
    """在本地执行一条 CMD/Shell 命令，返回合并后的输出与退出码。

    说明：该接口用于「小助手」本机运维场景，仅在用户本机 backend 生效。
    Windows 下通过 `cmd /c` 执行，Linux/Mac 下通过 `sh -c` 执行。
    """
    data = request.get_json() or {}
    command = (data.get('command') or '').strip()
    if not command:
        return jsonify({'success': False, 'message': '请输入要执行的命令'})

    cwd = (data.get('cwd') or '').strip() or None
    if cwd and not os.path.isdir(cwd):
        return jsonify({'success': False, 'message': f'工作目录不存在: {cwd}'})

    timeout = int(data.get('timeout', 60))
    if timeout < 1 or timeout > 600:
        timeout = 60

    # Windows 控制台默认使用 GBK/GB18030（OEM 代码页）输出，
    # 这里先切换到 UTF-8 代码页，使输出统一为 UTF-8，避免中文乱码。
    full_command = command
    if _WINDOWS:
        full_command = f'chcp 65001 > nul 2>&1 && {command}'

    try:
        if _WINDOWS:
            proc = _subprocess.Popen(
                ['cmd', '/c', full_command],
                stdout=_subprocess.PIPE,
                stderr=_subprocess.STDOUT,
                cwd=cwd,
                creationflags=0x08000000,
            )
        else:
            proc = _subprocess.Popen(
                ['sh', '-c', command],
                stdout=_subprocess.PIPE,
                stderr=_subprocess.STDOUT,
                cwd=cwd,
            )

        try:
            out_bytes, _ = proc.communicate(timeout=timeout)
        except _subprocess.TimeoutExpired:
            proc.kill()
            out_bytes, _ = proc.communicate()
            out = _decode_console_output(out_bytes)
            return jsonify({
                'success': False,
                'message': f'命令执行超时（>{timeout}s），已强制结束',
                'data': {'stdout': out or '', 'exitCode': None}
            })

        out = _decode_console_output(out_bytes)
        return jsonify({
            'success': True,
            'data': {
                'stdout': out or '',
                'exitCode': proc.returncode,
            }
        })
    except Exception as e:
        return jsonify({'success': False, 'message': f'执行失败: {str(e)}'})


# ===================== 文件浏览器工具 =====================

IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.ico', '.tiff', '.tif'}


@app.route('/api/file-browser/drives', methods=['GET'])
def api_file_browser_drives():
    """获取系统所有磁盘盘符"""
    try:
        drives = []
        for part in psutil.disk_partitions(all=False):
            if 'cdrom' in part.opts.lower():
                continue
            try:
                usage = psutil.disk_usage(part.mountpoint)
                drives.append({
                    'mount': part.mountpoint,
                    'fstype': part.fstype,
                    'total': round(usage.total / (1024 ** 3), 1),
                    'used': round(usage.used / (1024 ** 3), 1),
                    'free': round(usage.free / (1024 ** 3), 1),
                    'percent': usage.percent,
                })
            except PermissionError:
                drives.append({
                    'mount': part.mountpoint,
                    'fstype': part.fstype,
                    'total': 0, 'used': 0, 'free': 0, 'percent': 0,
                })
            except Exception:
                continue
        return jsonify({'success': True, 'data': drives})
    except Exception as e:
        return jsonify({'success': False, 'message': f'获取磁盘信息失败: {str(e)}'})


@app.route('/api/file-browser/list', methods=['GET'])
def api_file_browser_list():
    """列出指定目录下的文件和文件夹"""
    dir_path = request.args.get('path', '')
    if not dir_path:
        # 默认返回磁盘列表
        return api_file_browser_drives()

    dir_path = os.path.abspath(dir_path)
    if not os.path.exists(dir_path):
        return jsonify({'success': False, 'message': '路径不存在'})
    if not os.path.isdir(dir_path):
        return jsonify({'success': False, 'message': '路径不是文件夹'})

    try:
        items = []
        for name in os.listdir(dir_path):
            full_path = os.path.join(dir_path, name)
            try:
                stat = os.stat(full_path)
                is_dir = os.path.isdir(full_path)
                ext = os.path.splitext(name)[1].lower() if not is_dir else ''
                items.append({
                    'name': name,
                    'path': full_path,
                    'isDir': is_dir,
                    'size': stat.st_size if not is_dir else 0,
                    'modified': stat.st_mtime,
                    'ext': ext,
                    'isImage': ext in IMAGE_EXTS,
                })
            except (PermissionError, OSError):
                continue
        # 文件夹在前，按名称排序
        items.sort(key=lambda x: (not x['isDir'], x['name'].lower()))
        return jsonify({'success': True, 'data': items, 'path': dir_path})
    except PermissionError:
        return jsonify({'success': False, 'message': '没有权限访问该目录'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'读取目录失败: {str(e)}'})


@app.route('/api/file-browser/thumbnail', methods=['GET'])
def api_file_browser_thumbnail():
    """获取图片缩略图（base64）"""
    file_path = request.args.get('path', '')
    if not file_path or not os.path.isfile(file_path):
        return jsonify({'success': False, 'message': '文件不存在'})

    ext = os.path.splitext(file_path)[1].lower()
    if ext not in IMAGE_EXTS:
        return jsonify({'success': False, 'message': '不是图片文件'})

    try:
        from PIL import Image
        import base64
        from io import BytesIO

        img = Image.open(file_path)
        img.thumbnail((120, 120))
        if img.mode in ('RGBA', 'P'):
            img = img.convert('RGB')
        buf = BytesIO()
        img.save(buf, format='JPEG', quality=75)
        b64 = base64.b64encode(buf.getvalue()).decode('utf-8')
        return jsonify({'success': True, 'data': f'data:image/jpeg;base64,{b64}'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'生成缩略图失败: {str(e)}'})


@app.route('/api/file-browser/preview', methods=['GET'])
def api_file_browser_preview():
    """获取图片预览（大图，base64）"""
    file_path = request.args.get('path', '')
    if not file_path or not os.path.isfile(file_path):
        return jsonify({'success': False, 'message': '文件不存在'})

    ext = os.path.splitext(file_path)[1].lower()
    if ext not in IMAGE_EXTS:
        return jsonify({'success': False, 'message': '不是图片文件'})

    try:
        from PIL import Image
        import base64
        from io import BytesIO

        img = Image.open(file_path)
        img.thumbnail((1200, 1200))
        if img.mode in ('RGBA', 'P'):
            img = img.convert('RGB')
        buf = BytesIO()
        img.save(buf, format='JPEG', quality=85)
        b64 = base64.b64encode(buf.getvalue()).decode('utf-8')
        return jsonify({'success': True, 'data': f'data:image/jpeg;base64,{b64}'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'生成预览图失败: {str(e)}'})


@app.route('/api/file-browser/rename', methods=['POST'])
def api_file_browser_rename():
    """批量重命名文件"""
    data = request.get_json() or {}
    renames = data.get('renames', [])
    # renames: [{ oldPath: str, newPath: str }]

    if not renames:
        return jsonify({'success': False, 'message': '没有需要重命名的文件'})

    results = []
    success_count = 0
    fail_count = 0

    for item in renames:
        old_path = item.get('oldPath', '')
        new_name = item.get('newName', '')
        if not old_path or not new_name:
            results.append({'path': old_path, 'success': False, 'message': '参数不完整'})
            fail_count += 1
            continue

        old_path = os.path.abspath(old_path)
        if not os.path.exists(old_path):
            results.append({'path': old_path, 'success': False, 'message': '原文件不存在'})
            fail_count += 1
            continue

        dir_name = os.path.dirname(old_path)
        new_path = os.path.join(dir_name, new_name)

        if old_path == new_path:
            results.append({'path': old_path, 'success': True, 'message': '名称未变化'})
            success_count += 1
            continue

        if os.path.exists(new_path):
            results.append({'path': old_path, 'success': False, 'message': '目标文件名已存在'})
            fail_count += 1
            continue

        try:
            os.rename(old_path, new_path)
            results.append({'path': new_path, 'success': True, 'message': '重命名成功'})
            success_count += 1
        except Exception as e:
            results.append({'path': old_path, 'success': False, 'message': f'失败: {str(e)}'})
            fail_count += 1

    return jsonify({
        'success': True,
        'data': {
            'results': results,
            'successCount': success_count,
            'failCount': fail_count,
        }
    })


@app.route('/api/file-browser/delete', methods=['POST'])
def api_file_browser_delete():
    """删除文件或文件夹"""
    data = request.get_json() or {}
    paths = data.get('paths', [])

    if not paths:
        return jsonify({'success': False, 'message': '没有指定要删除的文件'})

    results = []
    success_count = 0
    fail_count = 0

    for file_path in paths:
        if not file_path:
            results.append({'path': file_path, 'success': False, 'message': '路径为空'})
            fail_count += 1
            continue

        file_path = os.path.abspath(file_path)
        if not os.path.exists(file_path):
            results.append({'path': file_path, 'success': False, 'message': '文件不存在'})
            fail_count += 1
            continue

        try:
            if os.path.isdir(file_path):
                import shutil
                shutil.rmtree(file_path)
            else:
                os.remove(file_path)
            results.append({'path': file_path, 'success': True, 'message': '删除成功'})
            success_count += 1
        except Exception as e:
            results.append({'path': file_path, 'success': False, 'message': f'删除失败: {str(e)}'})
            fail_count += 1

    return jsonify({
        'success': True,
        'data': {
            'results': results,
            'successCount': success_count,
            'failCount': fail_count,
        }
    })


@app.route('/api/file-browser/open', methods=['GET'])
def api_file_browser_open():
    """用系统默认程序打开文件"""
    file_path = request.args.get('path', '')
    if not file_path or not os.path.exists(file_path):
        return jsonify({'success': False, 'message': '文件不存在'})
    try:
        os.startfile(file_path)
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'message': f'打开失败: {str(e)}'})


# ===================== 打印机修复工具（执行 tools/打印机修复 下脚本） =====================

def _resolve_tools_dir() -> str:
    """定位打印机修复工具所在的父目录（即包含『打印机修复』文件夹的目录）。

    不同环境下『打印机修复』的实际位置不同：
    - 生产环境（electron 打包）：backend.js 注入 TOOLS_DIR=resources/backend，
      实际路径为 resources/backend/打印机修复（无 tools 层）。
    - 开发环境：源码位于 backend/src/tools/打印机修复（带 tools 层）。

    解析策略：优先使用 TOOLS_DIR，并兼容「TOOLS_DIR 本身」与「TOOLS_DIR/tools」
    两种层级；最后回退到源码目录的 tools 路径。
    """
    def _has_printer_fix(d: str) -> bool:
        return bool(d) and os.path.isdir(os.path.join(d, '打印机修复'))

    # 1) 优先使用 electron 注入的 TOOLS_DIR，兼容带/不带 tools 子层
    env_dir = os.environ.get('TOOLS_DIR')
    if env_dir:
        if _has_printer_fix(env_dir):
            return env_dir
        alt = os.path.join(env_dir, 'tools')
        if _has_printer_fix(alt):
            return alt

    # 2) 开发环境回退：backend/src -> backend/src/tools
    src_dir = os.path.dirname(os.path.abspath(__file__))
    candidate = os.path.join(src_dir, 'tools')
    if _has_printer_fix(candidate):
        return candidate
    candidate2 = os.path.join(os.path.dirname(src_dir), 'tools')
    if _has_printer_fix(candidate2):
        return candidate2

    # 3) 实在找不到，返回最可能的值（让调用方报清晰错误）
    return env_dir or candidate or src_dir


# 可在页面直接执行的打印机修复脚本/软件类型
_PRINTER_FIX_EXECUTABLE_EXTS = ('.exe', '.bat', '.msu', '.reg')


@app.route('/api/printer-fix/list', methods=['GET'])
def api_printer_fix_list():
    """枚举 tools/打印机修复 目录下的修复脚本，返回分类树（子文件夹 + 可运行文件）。"""
    try:
        tools_dir = _resolve_tools_dir()
        base = os.path.join(tools_dir, '打印机修复')
        if not os.path.isdir(base):
            return jsonify({
                'success': False,
                'message': f'未找到打印机修复工具目录: {base}',
                'data': {'base': base, 'categories': [], 'files': []},
            })

        files = []          # 根目录下的可运行文件
        categories = []     # 子文件夹（每个含若干可运行文件）

        for entry in sorted(os.listdir(base)):
            full = os.path.join(base, entry)
            if os.path.isfile(full):
                if entry.lower().endswith(_PRINTER_FIX_EXECUTABLE_EXTS):
                    files.append({
                        'name': entry,
                        'path': full.replace('\\', '/'),
                        'ext': os.path.splitext(entry)[1].lower(),
                        'size': os.path.getsize(full),
                    })
            elif os.path.isdir(full):
                sub_files = []
                for f in sorted(os.listdir(full)):
                    fp = os.path.join(full, f)
                    if os.path.isfile(fp) and f.lower().endswith(_PRINTER_FIX_EXECUTABLE_EXTS):
                        sub_files.append({
                            'name': f,
                            'path': fp.replace('\\', '/'),
                            'ext': os.path.splitext(f)[1].lower(),
                            'size': os.path.getsize(fp),
                        })
                if sub_files:
                    categories.append({
                        'name': entry,
                        'files': sub_files,
                    })

        return jsonify({
            'success': True,
            'data': {
                'base': base.replace('\\', '/'),
                'categories': categories,
                'files': files,
            },
        })
    except Exception as e:
        return jsonify({'success': False, 'message': f'读取打印机修复工具列表失败: {str(e)}'})


@app.route('/api/printer-fix/run', methods=['POST'])
def api_printer_fix_run():
    """执行一个打印机修复脚本/软件。

    仅允许执行 tools/打印机修复 目录内的 .exe/.bat/.msu/.reg 文件，
    防止任意命令执行漏洞。
    """
    data = request.get_json() or {}
    target = (data.get('path') or '').strip()

    if not target:
        return jsonify({'success': False, 'message': '缺少 path 参数'})

    # 归一化并校验：必须位于 tools/打印机修复 目录内
    tools_dir = _resolve_tools_dir()
    base = os.path.normpath(os.path.join(tools_dir, '打印机修复'))
    norm_target = os.path.normpath(target)
    if not norm_target.lower().startswith(base.lower() + os.sep) and norm_target.lower() != base.lower():
        return jsonify({'success': False, 'message': '非法路径：只能执行打印机修复工具目录内的文件'})
    if not os.path.isfile(norm_target):
        return jsonify({'success': False, 'message': f'文件不存在: {target}'})

    ext = os.path.splitext(norm_target)[1].lower()
    if ext not in _PRINTER_FIX_EXECUTABLE_EXTS:
        return jsonify({'success': False, 'message': f'不支持的文件类型: {ext}'})

    try:
        if ext == '.reg':
            # 导入注册表（静默）
            _subprocess.Popen(
                ['reg', 'import', norm_target],
                creationflags=0x08000000,
            )
            return jsonify({'success': True, 'message': f'已导入注册表: {os.path.basename(norm_target)}'})
        elif ext == '.msu':
            # Windows 更新补丁
            _subprocess.Popen(
                ['wusa', norm_target],
                creationflags=0x08000000,
            )
            return jsonify({'success': True, 'message': f'已启动更新补丁: {os.path.basename(norm_target)}'})
        else:
            # .exe / .bat：用系统关联程序打开，保持工作目录为脚本所在目录（.bat 依赖 %~dp0）
            os.startfile(norm_target)
            return jsonify({'success': True, 'message': f'已启动: {os.path.basename(norm_target)}'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'执行失败: {str(e)}'})


# ===================== 磁盘空间分析（WizTree 风格） =====================

def disk_usage_scan_op(root: str):
    """全量扫描整棵目录树，流式输出每个文件夹（含根）的大小节点。

    提速要点：
    1. 每个目录只 scandir 一次，并用 DirEntry.stat(follow_symlinks=False)
       读取缓存的文件大小，避免逐个文件再发一次系统调用（Windows 上收益明显）；
    2. 采用迭代式（显式栈）后序遍历，不使用递归，避免深目录递归爆栈；
    3. 不再为了进度百分比而预先整盘 walk 两遍，省掉一半 I/O。

    子目录先于父目录输出，前端据此自底向上累加即可组装成完整树。
    """
    import os as _os

    root = _os.path.abspath(root)
    dir_sizes: dict[str, int] = {}
    scanned = 0
    # 迭代式后序遍历：pre 阶段 collect 子项，post 阶段计算并产出节点
    stack = [(root, "pre")]
    entries_cache: dict[str, list] = {}
    try:
        while stack:
            dp, phase = stack.pop()
            if phase == "pre":
                try:
                    with _os.scandir(dp) as it:
                        entries = list(it)
                except (OSError, PermissionError):
                    entries = []
                entries_cache[dp] = entries
                stack.append((dp, "post"))
                # 先压子目录（反转以保持接近原顺序）
                for entry in reversed(entries):
                    try:
                        if entry.is_dir(follow_symlinks=False):
                            stack.append((entry.path, "pre"))
                    except (OSError, PermissionError):
                        continue
            else:
                total = 0
                for entry in entries_cache.pop(dp):
                    try:
                        if entry.is_dir(follow_symlinks=False):
                            total += dir_sizes.get(entry.path, 0)
                        else:
                            total += entry.stat(follow_symlinks=False).st_size
                    except (OSError, PermissionError):
                        continue
                dir_sizes[dp] = total
                rel = _os.path.relpath(dp, root)
                depth = 0 if rel == "." else rel.count(_os.sep) + 1
                parent = _os.path.dirname(dp) if dp != root else None
                scanned += 1
                yield {
                    "type": "node",
                    "path": dp,
                    "parent": parent,
                    "size": total,
                    "depth": depth,
                    "name": _os.path.basename(dp) or dp,
                }
                if scanned % 500 == 0:
                    yield {
                        "type": "progress",
                        "scanned": scanned,
                        "current": dp,
                    }
    except Exception as e:
        yield {"type": "error", "message": f"扫描中断: {str(e)}"}
        return

    yield {
        "type": "done",
        "root": root,
        "rootSize": dir_sizes.get(root, 0),
    }


@app.route('/api/disk-usage/scan', methods=['GET'])
def api_disk_usage_scan():
    """全量扫描指定路径下所有文件夹的大小（SSE 流式返回整棵树）"""
    path = request.args.get('path', '')

    if not path or not os.path.exists(path):
        return jsonify({'success': False, 'message': '路径不存在'})
    if not os.path.isdir(path):
        return jsonify({'success': False, 'message': '路径不是文件夹'})

    def op():
        return disk_usage_scan_op(path)

    return create_progress_task("磁盘空间扫描", op)


# ===================== 图片批量转 PDF =====================
PDF_PAGE_SIZES = {
    'A4V': (210, 297),
    'A4H': (297, 210),
    'A5': (148, 210),
}


def _pdf_unique_path(directory: str, filename: str) -> str:
    """返回目录内不冲突的文件的完整路径（冲突时加 (1)(2)...）"""
    base = os.path.join(directory, filename)
    if not os.path.exists(base):
        return base
    stem, ext = os.path.splitext(base)
    i = 1
    while True:
        cand = f"{stem}({i}){ext}"
        if not os.path.exists(cand):
            return cand
        i += 1


def _pdf_prepare_image(image_path: str) -> Image.Image:
    """打开图片并转为白底 RGB（处理透明/调色板）"""
    im = Image.open(image_path)
    im.load()
    if im.mode in ('RGBA', 'P', 'LA'):
        # 透明区域填白
        bg = Image.new('RGB', im.size, (255, 255, 255))
        if im.mode == 'P':
            im = im.convert('RGBA')
        elif im.mode == 'LA':
            im = im.convert('RGBA')
        bg.paste(im, mask=im.split()[-1] if im.mode == 'RGBA' else None)
        im = bg
    elif im.mode != 'RGB':
        im = im.convert('RGB')
    return im


# 字体名称 -> 字体文件路径 映射（找不到时回退到系统常见字体）
PDF_FONT_REGISTRY = {
    'Calibri': 'C:/Windows/Fonts/calibri.ttf',
    'Arial': 'C:/Windows/Fonts/arial.ttf',
    '微软雅黑': 'C:/Windows/Fonts/msyh.ttc',
    'Microsoft YaHei': 'C:/Windows/Fonts/msyh.ttc',
    '黑体': 'C:/Windows/Fonts/simhei.ttf',
    'SimHei': 'C:/Windows/Fonts/simhei.ttf',
    '宋体': 'C:/Windows/Fonts/simsun.ttc',
    'SimSun': 'C:/Windows/Fonts/simsun.ttc',
    'Times New Roman': 'C:/Windows/Fonts/times.ttf',
    '等线': 'C:/Windows/Fonts/Deng.ttf',
    '楷体': 'C:/Windows/Fonts/simkai.ttf',
    '仿宋': 'C:/Windows/Fonts/simfang.ttf',
}


def _pdf_resolve_font_path(font_name: str):
    """根据字体名称返回可用的字体文件路径，找不到时回退到系统常见字体"""
    candidates = []
    if font_name:
        p = PDF_FONT_REGISTRY.get(font_name)
        if p:
            candidates.append(p)
    candidates += [
        'C:/Windows/Fonts/arial.ttf',
        'C:/Windows/Fonts/msyh.ttc',
        'C:/Windows/Fonts/simhei.ttf',
        'C:/Windows/Fonts/simsun.ttc',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/Library/Fonts/Arial.ttf',
    ]
    for fp in candidates:
        if os.path.exists(fp):
            return fp
    return None


def _pdf_load_font(font_name: str, font_px: int):
    """按字体名称加载 PIL 字体，失败则使用默认字体"""
    from PIL import ImageFont
    fp = _pdf_resolve_font_path(font_name)
    if fp:
        try:
            return ImageFont.truetype(fp, font_px)
        except Exception:
            pass
    return ImageFont.load_default()


# 中文字体候选（西文字体不含中文字形，需回退到 CJK 字体才能显示中文）
_CJK_FONT_CANDIDATES = [
    'C:/Windows/Fonts/msyh.ttc',
    'C:/Windows/Fonts/simhei.ttf',
    'C:/Windows/Fonts/simsun.ttc',
    'C:/Windows/Fonts/Deng.ttf',
    '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/arphic/uming.ttc',
    '/System/Library/Fonts/PingFang.ttc',
    '/System/Library/Fonts/STHeiti Light.ttc',
    '/Library/Fonts/Arial Unicode.ttf',
]


def _pdf_has_cjk(s: str) -> bool:
    for ch in (s or ''):
        o = ord(ch)
        if (0x2E80 <= o <= 0x9FFF) or (0xF900 <= o <= 0xFAFF) or \
           (0xFF00 <= o <= 0xFFEF) or (0x3000 <= o <= 0x303F) or \
           (0x3400 <= o <= 0x4DBF) or (0x3040 <= o <= 0x30FF):
            return True
    return False


_cjk_font_cache: dict = {}
def _pdf_load_cjk_font(font_px: int):
    """加载一个支持中文的字体，用于西文字体缺失中文字形时的回退"""
    from PIL import ImageFont
    if font_px in _cjk_font_cache:
        return _cjk_font_cache[font_px]
    f = None
    for fp in _CJK_FONT_CANDIDATES:
        if os.path.exists(fp):
            try:
                f = ImageFont.truetype(fp, font_px)
                break
            except Exception:
                f = None
    if f is None:
        f = ImageFont.load_default()
    _cjk_font_cache[font_px] = f
    return f


def _pdf_mixed_metrics(d, text: str, primary_font, cjk_font):
    """计算中英混排文本的总宽度与各字形最大 ascent/descent（用于排版定位）"""
    total_w = 0
    ascent = 0
    descent = 0
    for ch in text:
        f = cjk_font if _pdf_has_cjk(ch) else primary_font
        bbox = d.textbbox((0, 0), ch, font=f)
        total_w += (bbox[2] - bbox[0])
        a = -bbox[1]
        de = bbox[3]
        if a > ascent:
            ascent = a
        if de > descent:
            descent = de
    return total_w, ascent, descent


def _pdf_draw_text_mixed(d, x, y, text, primary_font, cjk_font, fill,
                         stroke_width=0, stroke_fill=None, anchor='la'):
    """逐字符绘制，中文用 cjk_font、西文用 primary_font，从而支持中英混排"""
    chars = list(text)
    items = []
    total_w = 0
    ascent = 0
    descent = 0
    for ch in chars:
        f = cjk_font if _pdf_has_cjk(ch) else primary_font
        bbox = d.textbbox((0, 0), ch, font=f)
        w = bbox[2] - bbox[0]
        a = -bbox[1]
        de = bbox[3]
        items.append((ch, f, w))
        total_w += w
        if a > ascent:
            ascent = a
        if de > descent:
            descent = de
    if anchor == 'mm':
        sx = x - total_w / 2.0
        sy = y - (ascent + descent) / 2.0
    else:
        sx = x
        sy = y
    cx = sx
    for ch, f, w in items:
        try:
            d.text((cx, sy), ch, font=f, fill=fill, anchor='la',
                   stroke_width=stroke_width, stroke_fill=stroke_fill)
        except TypeError:
            d.text((cx, sy), ch, font=f, fill=fill, anchor='la')
        cx += w


def _pdf_draw_watermark(canvas: Image.Image, wm: dict, dpi: int) -> None:
    """在已绘制好的页面画布上叠加文字水印（支持任意位置/旋转/透明度/颜色/粗细）"""
    from PIL import ImageDraw, ImageFont

    text = (wm.get('text') or '').strip()
    if not text:
        return

    x_frac = float(wm.get('x', 0.5))
    y_frac = float(wm.get('y', 0.5))
    pt = float(wm.get('font_size_pt', 36))
    opacity = float(wm.get('opacity', 0.3))
    rotation = float(wm.get('rotation', 0))
    weight = float(wm.get('weight', 0) or 0)
    color = (wm.get('color') or '#888888').lstrip('#')
    if len(color) == 3:
        color = ''.join(c * 2 for c in color)
    try:
        r = int(color[0:2], 16)
        g = int(color[2:4], 16)
        b = int(color[4:6], 16)
    except Exception:
        r, g, b = 136, 136, 136
    alpha = int(max(0.0, min(1.0, opacity)) * 255)
    if alpha <= 0:
        return

    font_px = max(4, int(round(pt / 72 * dpi)))
    # 粗细：以字号比例为基准的描边像素（与前端 -webkit-text-stroke 比例一致）
    stroke_px = max(0, int(round(weight * 0.05 * font_px)))
    font = _pdf_load_font(wm.get('font'), font_px)
    cjk_font = _pdf_load_cjk_font(font_px)

    W, H = canvas.size
    x_px = int(x_frac * W)
    y_px = int(y_frac * H)

    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    fill = (r, g, b, alpha)
    stroke = (r, g, b, alpha)
    # 中英混排绘制（中文自动回退中文字体），anchor='mm' 以文字中心为锚点
    _pdf_draw_text_mixed(d, x_px, y_px, text, font, cjk_font, fill,
                         stroke_width=stroke_px, stroke_fill=stroke, anchor='mm')

    layer = layer.rotate(rotation, center=(x_px, y_px), expand=False)
    canvas.paste(layer, (0, 0), layer)


def _pdf_draw_name_label(canvas, label, img_x, img_y, img_w, img_h, dpi, cfg):
    """在每张图片底部中央绘制其文件名（透明文字，超出图片宽度时自动缩小字号）"""
    from PIL import ImageDraw, ImageFont

    if cfg.get('strip_ext'):
        label = os.path.splitext(label or '')[0]
    label = (label or '').strip()
    if not label:
        return

    opacity = float(cfg.get('opacity', 1.0))
    weight = float(cfg.get('weight', 0) or 0)
    padding_mm = float(cfg.get('padding_mm', 3))
    color = (cfg.get('color') or '#333333').lstrip('#')
    if len(color) == 3:
        color = ''.join(c * 2 for c in color)
    try:
        r = int(color[0:2], 16)
        g = int(color[2:4], 16)
        b = int(color[4:6], 16)
    except Exception:
        r, g, b = 51, 51, 51
    alpha = int(max(0.0, min(1.0, opacity)) * 255)
    if alpha <= 0:
        return

    pt = float(cfg.get('font_size_pt', 10))
    # 允许负数间距（负数表示标注更靠近/越过图片底部边缘）
    padding_px = int(round(padding_mm / 25.4 * dpi))
    max_w = max(10, img_w - 4)
    font_px = max(6, int(round(pt / 72 * dpi)))

    # 先用用户设置的字号测量实际混排宽度（中文用中文字体，英文用所选字体）
    measure = ImageDraw.Draw(Image.new('RGBA', (10, 10)))
    try:
        font = _pdf_load_font(cfg.get('font'), font_px)
    except Exception:
        font = ImageFont.load_default()
    cjk_font = _pdf_load_cjk_font(font_px)
    tw, _a, _de = _pdf_mixed_metrics(measure, label, font, cjk_font)
    # 仅当超出图片宽度时才等比缩小到恰好放下（最小 4px，保证可读），
    # 不再强制压到 6px，从而让「字体大小」设置对中文真正生效
    if tw > max_w and tw > 0:
        scale = max_w / float(tw)
        font_px = max(4, int(round(font_px * scale)))
        try:
            font = _pdf_load_font(cfg.get('font'), font_px)
        except Exception:
            font = ImageFont.load_default()
        cjk_font = _pdf_load_cjk_font(font_px)

    stroke_px = max(0, int(round(weight * 0.05 * font_px)))
    # 计算实际绘制尺寸（中英混排）
    tw, ascent, descent = _pdf_mixed_metrics(measure, label, font, cjk_font)
    th = ascent + descent

    cx = img_x + img_w // 2
    bx = cx - tw // 2
    by = img_y + img_h - padding_px - th - (-ascent)
    if bx < 0:
        bx = 0
    if bx + tw > canvas.width:
        bx = canvas.width - tw

    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    fill = (r, g, b, alpha)
    stroke = (r, g, b, alpha)
    _pdf_draw_text_mixed(d, bx, by, label, font, cjk_font, fill,
                         stroke_width=stroke_px, stroke_fill=stroke, anchor='la')
    canvas.paste(layer, (0, 0), layer)


@app.route('/api/file-browser/images-to-pdf', methods=['POST'])
def api_file_browser_images_to_pdf():
    """把多张图片按网格排版合成为一个或多个 PDF"""
    data = request.get_json() or {}
    image_paths = data.get('image_paths', [])
    output_dir = data.get('output_dir', '')
    output_name = data.get('output_name', '') or '图片合并'
    page_size = data.get('page_size', 'A4V')
    page_width_mm = data.get('page_width_mm', 210)
    page_height_mm = data.get('page_height_mm', 297)
    margin_mm = data.get('margin_mm', 10)
    gap_mm = data.get('gap_mm', 0)
    rows = int(data.get('rows', 2) or 2)
    cols = int(data.get('cols', 2) or 2)
    mode = data.get('mode', 'single')
    group_count = int(data.get('group_count', 0) or 0)
    wm = data.get('watermark')
    name_label_cfg = data.get('name_label')

    image_names = data.get('image_names') or []
    if not isinstance(image_names, list):
        image_names = []
    if len(image_names) < len(image_paths):
        image_names = list(image_names) + [os.path.basename(p) for p in image_paths[len(image_names):]]
    items = list(zip(image_paths, image_names))

    if not image_paths:
        return jsonify({'success': False, 'message': '没有选择图片'})
    if not output_dir or not os.path.isdir(output_dir):
        return jsonify({'success': False, 'message': '输出目录无效'})
    if rows < 1 or cols < 1:
        return jsonify({'success': False, 'message': '行数和列数必须 >= 1'})

    if page_size == 'custom':
        w_mm, h_mm = float(page_width_mm), float(page_height_mm)
    else:
        w_mm, h_mm = PDF_PAGE_SIZES.get(page_size, PDF_PAGE_SIZES['A4V'])

    dpi = 200
    mm_to_px = lambda mm: int(round(mm / 25.4 * dpi))
    page_w, page_h = mm_to_px(w_mm), mm_to_px(h_mm)
    margin = mm_to_px(margin_mm)
    gap = mm_to_px(gap_mm)
    cell_w = (page_w - 2 * margin - (cols - 1) * gap) // cols if cols > 1 else (page_w - 2 * margin)
    cell_h = (page_h - 2 * margin - (rows - 1) * gap) // rows if rows > 1 else (page_h - 2 * margin)
    per_page = rows * cols

    if cell_w <= 0 or cell_h <= 0:
        return jsonify({'success': False, 'message': '页边距/间距过大或页面尺寸过小，无法排布图片'})

    # 分组
    if mode == 'multiple' and group_count >= 1:
        groups = [items[i:i + group_count] for i in range(0, len(items), group_count)]
    else:
        groups = [items]

    try:
        files = []
        skipped = []

        for gi, group in enumerate(groups, start=1):
            pages = []
            for i in range(0, len(group), per_page):
                chunk = group[i:i + per_page]
                canvas = Image.new('RGB', (page_w, page_h), (255, 255, 255))
                for idx, (imp, label) in enumerate(chunk):
                    r = idx // cols
                    c = idx % cols
                    try:
                        im = _pdf_prepare_image(imp)
                        im.thumbnail((cell_w, cell_h))
                        x = margin + c * (cell_w + gap) + (cell_w - im.width) // 2
                        y = margin + r * (cell_h + gap) + (cell_h - im.height) // 2
                        canvas.paste(im, (x, y))
                        if name_label_cfg:
                            _pdf_draw_name_label(canvas, label, x, y, im.width, im.height, dpi, name_label_cfg)
                    except Exception:
                        skipped.append(imp)
                        continue
                if wm:
                    _pdf_draw_watermark(canvas, wm, dpi)
                pages.append(canvas)

            if not pages:
                continue

            if len(groups) > 1:
                fname = f"{output_name}_{gi}.pdf"
            else:
                fname = output_name if output_name.lower().endswith('.pdf') else f"{output_name}.pdf"
            out_path = _pdf_unique_path(output_dir, fname)
            first = pages[0]
            first.save(out_path, save_all=True, append_images=pages[1:], resolution=dpi)
            files.append(out_path)

        return jsonify({
            'success': True,
            'data': {
                'files': files,
                'count': len(files),
                'skipped': skipped,
            }
        })
    except Exception as e:
        return jsonify({'success': False, 'message': f'生成 PDF 失败: {str(e)}'})




# ===================== 软件卸载工具（类 Geek Uninstaller） =====================
@app.route('/api/uninstall/list', methods=['GET'])
def api_uninstall_list():
    try:
        return jsonify(_list_apps())
    except Exception as e:
        return jsonify({"success": False, "message": f"读取已安装程序失败: {e}"})


@app.route('/api/uninstall/run', methods=['POST'])
def api_uninstall_run():
    data = request.get_json() or {}
    try:
        return jsonify(_run_uninstall(
            data.get('uninstall_string', ''),
            data.get('quiet_uninstall_string', ''),
            data.get('name', ''),
            silent=bool(data.get('silent', False)),
        ))
    except Exception as e:
        return jsonify({"success": False, "message": f"卸载失败: {e}"})


@app.route('/api/uninstall/scan-leftovers', methods=['POST'])
def api_uninstall_scan():
    data = request.get_json() or {}
    try:
        return jsonify(_scan_leftovers(
            data.get('name', ''),
            data.get('install_location', ''),
            data.get('registry_key', ''),
        ))
    except Exception as e:
        return jsonify({"success": False, "message": f"扫描残留失败: {e}"})


@app.route('/api/uninstall/remove-leftovers', methods=['POST'])
def api_uninstall_remove():
    data = request.get_json() or {}
    try:
        return jsonify(_remove_leftovers(
            data.get('folders', []),
            data.get('registry_keys', []),
        ))
    except Exception as e:
        return jsonify({"success": False, "message": f"删除残留失败: {e}"})


# ===================== 解除文件占用 =====================

@app.route('/api/unlock/scan', methods=['POST'])
def api_unlock_scan():
    """扫描指定文件/文件夹被哪些进程占用"""
    data = request.get_json() or {}
    target_paths = data.get('paths', [])

    if not target_paths:
        return jsonify({'success': False, 'message': '请提供文件路径'})

    # 展开文件夹，收集所有文件路径
    all_files = []
    for p in target_paths:
        p = os.path.abspath(p)
        if os.path.isfile(p):
            all_files.append(p)
        elif os.path.isdir(p):
            for root, dirs, files in os.walk(p):
                for f in files:
                    all_files.append(os.path.join(root, f))

    if not all_files:
        return jsonify({'success': True, 'data': [], 'message': '未找到任何文件'})

    # 归一化路径用于比较
    norm_files = {os.path.normpath(f).lower(): f for f in all_files}

    results = []
    seen = set()  # 去重 (pid, file_path)

    for proc in psutil.process_iter(['pid', 'name']):
        try:
            for f in proc.open_files():
                norm = os.path.normpath(f.path).lower()
                if norm in norm_files:
                    key = (proc.info['pid'], norm_files[norm])
                    if key not in seen:
                        seen.add(key)
                        results.append({
                            'file_path': norm_files[norm],
                            'proc_name': proc.info['name'] or 'Unknown',
                            'pid': proc.info['pid'],
                        })
        except (psutil.AccessDenied, psutil.NoSuchProcess):
            continue
        except Exception:
            continue

    return jsonify({'success': True, 'data': results, 'total': len(results)})


@app.route('/api/unlock/kill', methods=['POST'])
def api_unlock_kill():
    """结束指定进程以解除文件占用"""
    data = request.get_json() or {}
    pid = data.get('pid')

    if not pid:
        return jsonify({'success': False, 'message': '请提供进程 PID'})

    try:
        proc = psutil.Process(int(pid))
        proc_name = proc.name()
        proc.terminate()
        # 等待进程结束
        try:
            proc.wait(timeout=5)
        except psutil.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=3)
        return jsonify({
            'success': True,
            'message': f'已终止进程 {proc_name} (PID: {pid})'
        })
    except psutil.NoSuchProcess:
        return jsonify({'success': False, 'message': f'进程 PID={pid} 不存在'})
    except psutil.AccessDenied:
        return jsonify({'success': False, 'message': f'无权限终止 PID={pid}，请以管理员身份运行'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'终止进程失败: {str(e)}'})


# ===================== 进程管理器 =====================

@app.route('/api/process/list', methods=['GET'])
def api_process_list():
    """获取所有运行中的进程列表"""
    try:
        processes = []
        for proc in psutil.process_iter(['pid', 'name', 'exe', 'cpu_percent', 'memory_info', 'num_threads', 'status']):
            try:
                info = proc.info
                mem = info.get('memory_info')
                processes.append({
                    'pid': info['pid'],
                    'name': info['name'] or 'Unknown',
                    'exe': info.get('exe') or '',
                    'cpu_percent': info.get('cpu_percent') or 0.0,
                    'mem_rss': mem.rss if mem else 0,
                    'num_threads': info.get('num_threads') or 0,
                    'status': info.get('status', 'unknown'),
                })
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                continue
        # 按 CPU 降序
        processes.sort(key=lambda x: x['cpu_percent'], reverse=True)
        return jsonify({'success': True, 'data': processes, 'total': len(processes)})
    except Exception as e:
        return jsonify({'success': False, 'message': f'获取进程列表失败: {str(e)}'})


@app.route('/api/process/kill', methods=['POST'])
def api_process_kill():
    """结束指定进程"""
    data = request.get_json() or {}
    pid = data.get('pid')

    if not pid:
        return jsonify({'success': False, 'message': '请提供进程 PID'})

    try:
        proc = psutil.Process(int(pid))
        proc_name = proc.name()
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except psutil.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=3)
        return jsonify({
            'success': True,
            'message': f'已终止进程 {proc_name} (PID: {pid})'
        })
    except psutil.NoSuchProcess:
        return jsonify({'success': False, 'message': f'进程 PID={pid} 不存在'})
    except psutil.AccessDenied:
        return jsonify({'success': False, 'message': f'无权限终止 PID={pid}，请以管理员身份运行'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'终止进程失败: {str(e)}'})


@app.route('/api/process/restart', methods=['POST'])
def api_process_restart():
    """重启指定进程（先结束再重新启动）"""
    data = request.get_json() or {}
    pid = data.get('pid')

    if not pid:
        return jsonify({'success': False, 'message': '请提供进程 PID'})

    try:
        proc = psutil.Process(int(pid))
        exe_path = proc.exe()
        proc_name = proc.name()

        # 先结束进程
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except psutil.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=3)

        # 重新启动
        if exe_path and os.path.exists(exe_path):
            new_proc = psutil.Popen([exe_path])
            return jsonify({
                'success': True,
                'new_pid': new_proc.pid,
                'message': f'已重启 {proc_name}，新 PID: {new_proc.pid}'
            })
        else:
            return jsonify({
                'success': False,
                'message': f'进程 {proc_name} 已结束，但找不到可执行文件路径，无法重新启动'
            })

    except psutil.NoSuchProcess:
        return jsonify({'success': False, 'message': f'进程 PID={pid} 不存在'})
    except psutil.AccessDenied:
        return jsonify({'success': False, 'message': f'无权限操作 PID={pid}，请以管理员身份运行'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'重启进程失败: {str(e)}'})


@app.route('/api/process/open-location', methods=['POST'])
def api_process_open_location():
    """在资源管理器中打开文件所在位置"""
    data = request.get_json() or {}
    file_path = data.get('path', '')

    if not file_path:
        return jsonify({'success': False, 'message': '请提供文件路径'})

    try:
        abs_path = os.path.abspath(file_path)
        if os.path.exists(abs_path):
            os.system(f'explorer /select,"{abs_path}"')
            return jsonify({'success': True, 'message': f'已打开文件位置'})
        else:
            # 文件不存在，尝试打开父目录
            parent_dir = os.path.dirname(abs_path)
            if os.path.exists(parent_dir):
                os.system(f'explorer /select,"{abs_path}"')
                return jsonify({'success': True, 'message': '已打开文件位置'})
            else:
                return jsonify({'success': False, 'message': '文件路径不存在'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'打开文件位置失败: {str(e)}'})


@app.route('/api/file-browser/save-image', methods=['POST'])
def api_file_browser_save_image():
    """保存 base64 图片到指定路径"""
    data = request.get_json() or {}
    data_url = data.get('data_url', '')
    output_dir = data.get('output_dir', '')
    filename = data.get('filename', 'image.png')

    if not data_url:
        return jsonify({'success': False, 'message': '请提供图片数据'})

    try:
        # 解析 base64 data URL
        import base64
        header, encoded = data_url.split(',', 1)
        image_data = base64.b64decode(encoded)

        # 确定输出目录
        save_dir = output_dir if output_dir and os.path.exists(output_dir) else os.path.expanduser('~/Desktop')
        save_path = os.path.join(save_dir, filename)

        # 处理文件名冲突
        if os.path.exists(save_path):
            name, ext = os.path.splitext(filename)
            counter = 1
            while os.path.exists(save_path):
                save_path = os.path.join(save_dir, f'{name}_{counter}{ext}')
                counter += 1

        with open(save_path, 'wb') as f:
            f.write(image_data)

        return jsonify({'success': True, 'data': {'path': save_path}, 'message': '保存成功'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'保存图片失败: {str(e)}'})


# ===================== 数据库管理工具 =====================
@app.route('/api/db/drivers', methods=['GET'])
def api_db_drivers():
    try:
        return jsonify({'code': 0, 'data': available_drivers()})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'获取驱动状态失败: {str(e)}'})


@app.route('/api/db/connections', methods=['GET'])
def api_db_connections():
    try:
        return jsonify({'code': 0, 'data': load_all()})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'读取连接列表失败: {str(e)}'})


@app.route('/api/db/connection', methods=['POST'])
def api_db_save_connection():
    try:
        data = request.get_json(silent=True) or {}
        rec = save(data)
        return jsonify({'code': 0, 'data': rec})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'保存失败: {str(e)}'})


@app.route('/api/db/connection/<cid>', methods=['DELETE'])
def api_db_delete_connection(cid):
    try:
        delete(cid)
        return jsonify({'code': 0, 'message': '已删除'})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'删除失败: {str(e)}'})


@app.route('/api/db/test', methods=['POST'])
def api_db_test():
    try:
        data = request.get_json(silent=True) or {}
        # 支持直接用完整配置测试（未保存），或用已保存连接的 id
        cfg = data if data.get('type') else (get_by_id(data.get('id')) or {})
        if not cfg.get('type'):
            return jsonify({'code': 1, 'message': '缺少连接信息'})
        res = test_connection(cfg)
        return jsonify({'code': 0, 'data': res})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'连接测试失败: {str(e)}'})


@app.route('/api/db/databases', methods=['GET'])
def api_db_databases():
    cid = request.args.get('connId', '')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    try:
        return jsonify({'code': 0, 'data': list_databases(cfg)})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'获取数据库列表失败: {str(e)}'})


@app.route('/api/db/objects', methods=['GET'])
def api_db_objects():
    cid = request.args.get('connId', '')
    database = request.args.get('database', '')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    try:
        return jsonify({'code': 0, 'data': list_objects(cfg, database)})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'获取表/视图列表失败: {str(e)}'})


@app.route('/api/db/columns', methods=['GET'])
def api_db_columns():
    cid = request.args.get('connId', '')
    database = request.args.get('database', '')
    obj = request.args.get('object', '')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    try:
        return jsonify({'code': 0, 'data': list_columns(cfg, database, obj)})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'获取字段列表失败: {str(e)}'})


@app.route('/api/db/execute', methods=['POST'])
def api_db_execute():
    data = request.get_json(silent=True) or {}
    cid = data.get('connId')
    cfg = get_by_id(cid)
    if not cfg and isinstance(data.get('config'), dict) and data['config'].get('type'):
        cfg = data['config']
    if not cfg or not cfg.get('type'):
        return jsonify({'code': 1, 'message': '连接不存在'})
    sql = (data.get('sql') or '').strip()
    if not sql:
        return jsonify({'code': 1, 'message': 'SQL 不能为空'})
    database = data.get('database')
    limit = int(data.get('limit', 200))
    offset = int(data.get('offset', 0))
    try:
        return jsonify({'code': 0, 'data': execute_sql(cfg, database, sql, limit, offset)})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'执行失败: {str(e)}'})


@app.route('/api/db/table-data', methods=['GET'])
def api_db_table_data():
    cid = request.args.get('connId', '')
    database = request.args.get('database', '')
    table = request.args.get('table', '')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    if not table:
        return jsonify({'code': 1, 'message': '缺少表名'})
    try:
        page = int(request.args.get('page', 1))
        page_size = int(request.args.get('pageSize', 100))
        order_by = request.args.get('orderBy') or None
        order = request.args.get('order', 'ASC')
        return jsonify({'code': 0, 'data': read_table(cfg, database, table, page, page_size, order_by, order)})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'读取表数据失败: {str(e)}'})


# ===================== 数据库写操作（CRUD / 导入导出） =====================
@app.route('/api/db/primary-key', methods=['GET'])
def api_db_primary_key():
    cid = request.args.get('connId', '')
    database = request.args.get('database', '')
    table = request.args.get('table', '')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    if not table:
        return jsonify({'code': 1, 'message': '缺少表名'})
    try:
        return jsonify({'code': 0, 'data': get_primary_key(cfg, database, table)})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'获取主键失败: {str(e)}'})


@app.route('/api/db/save-row', methods=['POST'])
def api_db_save_row():
    data = request.get_json(silent=True) or {}
    cid = data.get('connId')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    table = data.get('table')
    if not table:
        return jsonify({'code': 1, 'message': '缺少表名'})
    try:
        affected = save_row(cfg, data.get('database'), table, data.get('mode', 'insert'),
                            data.get('columns', []), data.get('values', {}), data.get('pk', []))
        return jsonify({'code': 0, 'data': {'affected': affected}})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'保存失败: {str(e)}'})


@app.route('/api/db/delete-row', methods=['POST'])
def api_db_delete_row():
    data = request.get_json(silent=True) or {}
    cid = data.get('connId')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    table = data.get('table')
    if not table:
        return jsonify({'code': 1, 'message': '缺少表名'})
    try:
        affected = delete_row(cfg, data.get('database'), table, data.get('pk', []))
        return jsonify({'code': 0, 'data': {'affected': affected}})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'删除失败: {str(e)}'})


@app.route('/api/db/import-rows', methods=['POST'])
def api_db_import_rows():
    data = request.get_json(silent=True) or {}
    cid = data.get('connId')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    table = data.get('table')
    if not table:
        return jsonify({'code': 1, 'message': '缺少表名'})
    rows = data.get('rows', [])
    if not rows:
        return jsonify({'code': 1, 'message': '没有可导入的数据'})
    try:
        n = import_rows(cfg, data.get('database'), table, data.get('columns', []), rows)
        return jsonify({'code': 0, 'data': {'inserted': n}})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'导入失败: {str(e)}'})


@app.route('/api/db/run-sql', methods=['POST'])
def api_db_run_sql():
    data = request.get_json(silent=True) or {}
    cid = data.get('connId')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    sql = (data.get('sql') or '').strip()
    if not sql:
        return jsonify({'code': 1, 'message': 'SQL 内容不能为空'})
    try:
        count = run_script(cfg, data.get('database'), sql)
        return jsonify({'code': 0, 'data': {'statements': count}})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'执行失败: {str(e)}'})


@app.route('/api/db/ddl', methods=['GET'])
def api_db_ddl():
    cid = request.args.get('connId', '')
    database = request.args.get('database', '')
    table = request.args.get('table', '')
    cfg = get_by_id(cid)
    if not cfg:
        return jsonify({'code': 1, 'message': '连接不存在'})
    if not table:
        return jsonify({'code': 1, 'message': '缺少表名'})
    try:
        return jsonify({'code': 0, 'data': {'ddl': generate_ddl(cfg, database, table)}})
    except Exception as e:
        return jsonify({'code': 1, 'message': f'生成建表语句失败: {str(e)}'})


# 启动服务
if __name__ == '__main__':
    # 启动 SSH WebSocket 服务（独立端口，供前端 xterm 终端使用）
    try:
        start_ssh_ws_server()
    except Exception as e:
        print(f"[SSH WS] 启动异常: {e}")
    app.run(port=1494, threaded=True)
