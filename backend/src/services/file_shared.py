import os
import mimetypes
from flask import send_file
from datetime import datetime

def list_shared_files(path: str):
    """
    列出指定目录下的文件和文件夹
    返回：[{name, path, size, updateTime, isDirectory}]
    """
    result = []
    if not os.path.exists(path):
        return result
    for entry in os.scandir(path):
        stat = entry.stat()
        result.append({
            'name': entry.name,
            'path': entry.path,
            'size': '-' if entry.is_dir() else f'{stat.st_size // 1024} KB',
            'updateTime': datetime.fromtimestamp(stat.st_mtime).strftime('%Y-%m-%d %H:%M:%S'),
            'isDirectory': entry.is_dir()
        })
    # 文件夹优先
    result.sort(key=lambda x: (not x['isDirectory'], x['name'].lower()))
    return result

def open_shared_file(path: str):
    """
    如果是文件夹，返回其内容；如果是文件，尝试用系统默认程序打开
    """
    if os.path.isdir(path):
        return list_shared_files(path)
    else:
        # Windows下用os.startfile打开
        try:
            os.startfile(path)
            return {'code': 0, 'message': '已用系统默认程序打开'}
        except Exception as e:
            return {'code': 1, 'message': f'打开失败: {str(e)}'}

def download_shared_file(path: str):
    """
    以流的方式下载文件
    """
    if not os.path.isfile(path):
        return None
    mime_type, _ = mimetypes.guess_type(path)
    return send_file(path, mimetype=mime_type or 'application/octet-stream', as_attachment=True, download_name=os.path.basename(path))
