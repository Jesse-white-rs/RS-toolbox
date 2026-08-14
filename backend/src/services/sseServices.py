import os
import shutil
import time
import requests
from urllib.parse import urlparse
from uuid import uuid4
from typing import Generator
from PIL import Image
import pillow_heif
import subprocess
import psutil


# 关闭非必要后台进程
def close_unnecessary_processes():
    # 结束不必要的进程，例如占用过多内存的

    unnecessary_processes = ["notepad.exe"]  # 这是示例，可以替换为实际进程
    for proc in psutil.process_iter(attrs=['pid', 'name']):
        try:
            if proc.info['name'] in unnecessary_processes:
                proc.terminate()
                print(f"终止进程: {proc.info['name']}")
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue


# 清理用户临时文件
def clean_user_temp():
    user_temp_path = os.getenv('TEMP_RWG_00123')
    if user_temp_path:
        subprocess.run(f"del /f /s /q {user_temp_path}\\*", shell=True)


# 清理浏览器和系统缓存
def clean_browser_system_cache():
    # 清理 IE 缓存
    subprocess.run("RunDll32.exe InetCpl.cpl,ClearMyTracksByProcess 8", shell=True)  # IE


# 释放内存并刷新资源管理器
def refresh_explorer():
    # 释放内存
    subprocess.run("echo 3 > /proc/sys/vm/drop_caches", shell=True)  # Linux 示例, Windows 没有相同命令
    # 重启资源管理器
    subprocess.run("taskkill /f /im explorer.exe", shell=True)
    subprocess.run("start explorer.exe", shell=True)


def download_images_op(urls: list[str], save_dir: str, prefix: str = "") -> Generator[dict, None, None]:
    downloaded = []
    failed = []
    total = len(urls)

    for index, url in enumerate(urls, start=1):
        try:
            res = requests.get(url, timeout=10)
            res.raise_for_status()

            ext = os.path.splitext(urlparse(url).path)[1] or '.jpg'
            if not ext or len(ext) > 5:
                ext = '.jpg'

            if prefix:
                filename = f"{prefix}{index}{ext}"
            else:
                filename = f"{uuid4().hex}{ext}"
            full_path = os.path.join(save_dir, filename)
            with open(full_path, 'wb') as f:
                f.write(res.content)

            downloaded.append({'url': url, 'file': filename})
            yield {'message': f"✅ {index}/{total}: 下载成功"}
        except Exception as e:
            failed.append({'url': url, 'error': str(e)})
            yield {'message': f"❌ {index}/{total}: 下载失败 - {str(e)}"}

    final_msg = f"完成，共 {total} 条，成功 {len(downloaded)}，失败 {len(failed)}"
    yield {'code': 0, 'message': final_msg, 'data': {'downloaded': downloaded, 'failed': failed}}


def convert_heic_op(input_dir: str, output_dir: str) -> Generator[dict, None, None]:
    converted_files = []
    failed_files = []
    if not os.path.isdir(input_dir):
        yield {'code': 1, 'message': '输入文件夹不存在'}
        return
    if not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return
    files = [f for f in os.listdir(input_dir) if f.lower().endswith('.heic')]
    total = len(files)
    for idx, filename in enumerate(files, 1):
        heic_path = os.path.join(input_dir, filename)
        jpg_filename = os.path.splitext(filename)[0] + '.jpg'
        jpg_path = os.path.join(output_dir, jpg_filename)
        try:
            heif_file = pillow_heif.read_heif(heic_path)
            image = Image.frombytes(
                heif_file.mode,
                heif_file.size,
                heif_file.data,
                "raw"
            )
            image.save(jpg_path, format="JPEG")
            converted_files.append(filename)
            yield {'message': f"✅ {idx}/{total}: {filename} 转换成功"}
        except Exception as e:
            failed_files.append({'file': filename, 'error': str(e)})
            yield {'message': f"❌ {idx}/{total}: {filename} 转换失败 - {str(e)}"}
    final_msg = f"完成，共 {total} 个，成功 {len(converted_files)}，失败 {len(failed_files)}"
    yield {'code': 0, 'message': final_msg, 'data': {'converted': converted_files, 'failed': failed_files}}


def convert_webp_op(input_dir: str, output_dir: str) -> Generator[dict, None, None]:
    converted_files = []
    failed_files = []
    if not os.path.isdir(input_dir):
        yield {'code': 1, 'message': '输入文件夹不存在'}
        return
    if not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return
    files = [f for f in os.listdir(input_dir) if f.lower().endswith('.webp')]
    total = len(files)
    for idx, filename in enumerate(files, 1):
        input_path = os.path.join(input_dir, filename)
        output_path = os.path.join(output_dir, os.path.splitext(filename)[0] + '.jpg')
        try:
            with Image.open(input_path) as im:
                im.convert("RGB").save(output_path, "JPEG")
            converted_files.append(filename)
            yield {'message': f"✅ {idx}/{total}: {filename} 转换成功"}
        except Exception as e:
            failed_files.append({'file': filename, 'error': str(e)})
            yield {'message': f"❌ {idx}/{total}: {filename} 转换失败 - {str(e)}"}
    final_msg = f"完成，共 {total} 个，成功 {len(converted_files)}，失败 {len(failed_files)}"
    yield {'code': 0, 'message': final_msg, 'data': {'converted': converted_files, 'failed': failed_files}}


def convert_image_op(
    input_dir: str,
    output_dir: str,
    input_format: str,
    output_format: str,
) -> Generator[dict, None, None]:
    supported = {'jpg', 'jpeg', 'heic', 'webp', 'png'}
    src = (input_format or '').strip().lower().lstrip('.')
    dst = (output_format or '').strip().lower().lstrip('.')

    if src not in supported:
        yield {'code': 1, 'message': f'不支持的输入格式: {input_format}'}
        return
    if dst not in supported:
        yield {'code': 1, 'message': f'不支持的输出格式: {output_format}'}
        return
    if src == dst:
        yield {'code': 1, 'message': '输入格式和输出格式不能相同'}
        return

    converted_files = []
    failed_files = []

    if not os.path.isdir(input_dir):
        yield {'code': 1, 'message': '输入文件夹不存在'}
        return
    if not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return

    files = [f for f in os.listdir(input_dir) if f.lower().endswith(f'.{src}')]
    total = len(files)
    if total == 0:
        yield {'code': 1, 'message': f'输入目录未找到 .{src} 文件'}
        return

    pil_format = 'JPEG' if dst in {'jpg', 'jpeg'} else dst.upper()

    for idx, filename in enumerate(files, 1):
        input_path = os.path.join(input_dir, filename)
        output_name = f"{os.path.splitext(filename)[0]}.{dst}"
        output_path = os.path.join(output_dir, output_name)
        try:
            if src == 'heic':
                heif_file = pillow_heif.read_heif(input_path)
                image = Image.frombytes(
                    heif_file.mode,
                    heif_file.size,
                    heif_file.data,
                    "raw",
                )
            else:
                image = Image.open(input_path)

            # JPEG 不支持透明通道，统一转 RGB
            if dst in {'jpg', 'jpeg'} and image.mode in ('RGBA', 'LA', 'P'):
                image = image.convert('RGB')
            elif image.mode == 'P':
                image = image.convert('RGBA')

            image.save(output_path, format=pil_format)
            image.close()

            converted_files.append({'from': filename, 'to': output_name})
            yield {'message': f"✅ {idx}/{total}: {filename} -> {output_name}"}
        except Exception as e:
            failed_files.append({'file': filename, 'error': str(e)})
            yield {'message': f"❌ {idx}/{total}: {filename} 转换失败 - {str(e)}"}

    final_msg = f"完成，共 {total} 个，成功 {len(converted_files)}，失败 {len(failed_files)}"
    yield {'code': 0, 'message': final_msg, 'data': {'converted': converted_files, 'failed': failed_files}}


# ===================== 新增：标准化的一键修复类 SSE 操作 =====================

def optimize_pc_op() -> Generator[dict, None, None]:
    steps = [
        ("关闭非必要后台进程", close_unnecessary_processes),
        ("清理用户临时文件", clean_user_temp),
        ("清理浏览器和系统缓存", clean_browser_system_cache),
        ("释放内存并刷新资源管理器", refresh_explorer),
    ]
    total = len(steps)
    for i, (step, action) in enumerate(steps, 1):
        try:
            action()  # 执行对应的清理动作
            yield {'message': f"✅ {i}/{total}: {step} 完成"}
        except Exception as e:
            yield {'message': f"❌ {i}/{total}: {step} 失败 - {str(e)}"}
    yield {'code': 0, 'message': f"完成，共 {total} 步，全部执行结束"}


# ===================== Excel 压缩 =====================

def _compress_xlsx_zip(input_path: str, output_path: str, compress_level: int,
                       image_quality: int = None):
    """纯 ZIP 级别重新打包 xlsx，不经过 openpyxl 读写，完整保留样式。
    
    Args:
        input_path: 输入 xlsx 文件路径
        output_path: 输出文件路径
        compress_level: ZIP deflate 压缩级别 (1-9)
        image_quality: 图片 JPEG 质量 (1-100)，为 None 时不压缩图片
    """
    import zipfile
    import io
    import tempfile
    import shutil

    temp_fd, temp_path = tempfile.mkstemp(suffix='.xlsx')
    os.close(temp_fd)

    try:
        with zipfile.ZipFile(input_path, 'r') as zin:
            with zipfile.ZipFile(temp_path, 'w', zipfile.ZIP_DEFLATED,
                                 compresslevel=compress_level) as zout:
                for item in zin.infolist():
                    data = zin.read(item.filename)
                    name_lower = item.filename.lower()

                    # 仅当指定了 image_quality 时才压缩图片
                    if (image_quality is not None
                            and '/media/' in name_lower
                            and name_lower.endswith(('.png', '.jpg', '.jpeg', '.bmp',
                                                     '.gif', '.tiff', '.webp'))):
                        try:
                            img = Image.open(io.BytesIO(data))

                            # JPEG 不支持透明通道，RGBA/LA/P 需转 RGB
                            if img.mode in ('RGBA', 'LA', 'P'):
                                img = img.convert('RGB')

                            out_buf = io.BytesIO()
                            img.save(out_buf, format='JPEG', quality=image_quality,
                                     optimize=True)
                            img.close()

                            new_data = out_buf.getvalue()
                            # 只在新数据更小时才替换
                            if len(new_data) < len(data):
                                data = new_data
                        except Exception:
                            pass  # 处理失败保留原样

                    # 保持原始 item 信息写入（保留文件时间等元数据）
                    zout.writestr(item, data)

        # 替换到目标路径
        shutil.move(temp_path, output_path)
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


def compress_excel_op(
    input_file: str,
    output_dir: str,
    compression_rate: int = 50,
) -> Generator[dict, None, None]:
    """Excel 压缩器：支持 .xls/.xlsx，压缩率 0-100"""
    import zipfile
    import shutil

    yield {'type': 'progress', 'progress': 5, 'message': '正在验证输入...'}

    # 参数校验
    if not input_file or not os.path.isfile(input_file):
        yield {'code': 1, 'message': '输入文件不存在'}
        return
    if not output_dir or not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return

    compression_rate = max(0, min(100, compression_rate))

    # 获取原始文件大小
    original_size = os.path.getsize(input_file)
    yield {
        'type': 'file_info',
        'original_size': original_size,
        'message': f'原始文件大小: {original_size / 1024:.1f} KB'
    }

    file_name = os.path.basename(input_file)
    name_without_ext, ext = os.path.splitext(file_name)
    ext_lower = ext.lower()

    # 映射参数：压缩率 -> ZIP 压缩级别 和 图片质量
    # compress_level: 1-9（ZIP deflate）
    # image_quality: 15-85（JPEG）
    zip_level = max(1, min(9, int(compression_rate / 100 * 8) + 1))
    image_quality = max(15, int(85 - compression_rate / 100 * 70))

    temp_input = None

    try:
        # .xls 文件先转换为 .xlsx
        if ext_lower == '.xls':
            yield {'type': 'progress', 'progress': 15, 'message': '检测到 .xls 格式，正在转换为 .xlsx...'}
            try:
                import win32com.client
                temp_input = os.path.join(output_dir, f'{name_without_ext}_temp.xlsx')
                excel = win32com.client.Dispatch('Excel.Application')
                excel.Visible = False
                excel.DisplayAlerts = False
                wb = excel.Workbooks.Open(os.path.abspath(input_file))
                # 强制晚期绑定，绕过本机损坏的 gen_py 早期绑定 SaveAs 包装器（否则报“找不到成员”）
                wb = win32com.client.dynamic.Dispatch(wb)
                # 51 = xlOpenXMLWorkbook（.xlsx，无宏）
                wb.SaveAs(os.path.abspath(temp_input), FileFormat=51)
                wb.Close(SaveChanges=False)
                excel.Quit()
                yield {'type': 'progress', 'progress': 30, 'message': '.xls -> .xlsx 转换完成'}
            except Exception as e:
                yield {'code': 1, 'message': f'.xls 转换失败: {str(e)}（需本机已安装 Excel）'}
                return
        elif ext_lower == '.xlsx':
            temp_input = input_file
        else:
            yield {'code': 1, 'message': f'不支持的文件格式: {ext}，仅支持 .xls 和 .xlsx'}
            return

        # 输出文件路径
        output_file = os.path.join(output_dir, f'{name_without_ext}_compressed.xlsx')

        # 根据压缩率选择策略（纯 ZIP 级别操作，不经过 openpyxl，完整保留样式）
        if compression_rate <= 15:
            # 轻度压缩：仅提高 ZIP 压缩级别，不动图片，不碰内容
            yield {'type': 'progress', 'progress': 40, 'message': '轻度压缩中（重新打包 + ZIP高压缩）...'}
            _compress_xlsx_zip(temp_input, output_file, zip_level)
        else:
            # 中度/重度压缩：提高 ZIP 压缩级别 + 压缩图片
            yield {'type': 'progress', 'progress': 40,
                   'message': f'压缩中（图片质量: {image_quality}%, ZIP级别: {zip_level}）...'}

            yield {'type': 'progress', 'progress': 60, 'message': '压缩图片中...'}
            _compress_xlsx_zip(temp_input, output_file, zip_level, image_quality=image_quality)

        # 清理临时文件
        if temp_input and ext_lower == '.xls' and os.path.exists(temp_input) and temp_input != input_file:
            os.remove(temp_input)

        yield {'type': 'progress', 'progress': 90, 'message': '压缩完成，正在确认结果...'}

        # 检查结果
        compressed_size = os.path.getsize(output_file)
        reduction = original_size - compressed_size
        reduction_pct = round(reduction / original_size * 100, 1) if original_size > 0 else 0

        yield {
            'type': 'progress',
            'progress': 100,
            'message': f'压缩完成: {original_size / 1024:.1f}KB → {compressed_size / 1024:.1f}KB（减小 {reduction_pct}%）'
        }

        yield {
            'code': 0,
            'message': f'Excel 压缩成功！减小 {reduction_pct}%',
            'compressed_size': compressed_size,
            'original_size': original_size,
            'output_file': output_file,
            'reduction_pct': reduction_pct,
        }

    except Exception as e:
        yield {'code': 1, 'message': f'压缩失败: {str(e)}'}


def compress_pdf_op(
    input_file: str,
    output_dir: str,
    compression_rate: int = 50,
) -> Generator[dict, None, None]:
    """PDF 压缩器：支持 .pdf，压缩率 0-100。
    轻度压缩(>=10%)：垃圾回收 + 原地再压缩字体/图片流，必要时温和重渲染为 JPEG。
    中/重度压缩：按压缩率将页面重渲染为 JPEG 图片重建（体积更小，但丢失文字层）。
    """
    yield {'type': 'progress', 'progress': 5, 'message': '正在验证输入...'}

    # 参数校验
    if not input_file or not os.path.isfile(input_file):
        yield {'code': 1, 'message': '输入文件不存在'}
        return
    if not output_dir or not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return

    compression_rate = max(0, min(100, compression_rate))

    original_size = os.path.getsize(input_file)
    yield {
        'type': 'file_info',
        'original_size': original_size,
        'message': f'原始文件大小: {original_size / 1024:.1f} KB'
    }

    if not input_file.lower().endswith('.pdf'):
        yield {'code': 1, 'message': '仅支持 .pdf 文件'}
        return

    file_name = os.path.basename(input_file)
    name_without_ext = os.path.splitext(file_name)[0]

    try:
        import fitz  # PyMuPDF
    except ImportError:
        yield {'code': 1, 'message': '未安装 PyMuPDF，无法压缩 PDF'}
        return

    try:
        import io
        import shutil
        import tempfile

        doc = fitz.open(input_file)

        # 大文件标记：超过 300MB 视为超大文件，采用更激进的降分辨率策略以提速
        is_huge = original_size > 300 * 1024 * 1024

        # 临时目录（避免把数百 MB 数据全部留在内存）
        tmp_dir = tempfile.mkdtemp(prefix='pdf_compress_')
        a_path = os.path.join(tmp_dir, 'a.pdf')
        b_path = os.path.join(tmp_dir, 'b.pdf')

        do_b = compression_rate >= 10
        # 超大文件且需要重渲染时，跳过策略 A（省内存、省时间），只走 B，
        # 否则两种方案都做、最后取体积更小者
        do_a = not (is_huge and do_b)

        size_a = None
        if do_a:
            yield {'type': 'progress', 'progress': 15, 'message': '正在流式压缩（保留文字）...'}
            doc.save(a_path, garbage=4, deflate=True, deflate_fonts=True,
                     deflate_images=True, clean=True, linear=False)
            size_a = os.path.getsize(a_path)

        size_b = None
        if do_b:
            yield {'type': 'progress', 'progress': 35, 'message': '正在重渲染页面...'}
            # 缩放系数：随压缩率单调下降（10% -> 0.92，50% -> 0.6，100% -> 0.3）。
            # 注意：低端也必须真正降分辨率，否则重渲染出的图片不比原图小，导致压缩无效。
            zoom = max(0.3, 1.0 - compression_rate / 100 * 0.7)
            # 超大文件进一步降低分辨率，显著提升处理速度
            if is_huge:
                zoom = min(zoom, 0.5)
            # JPEG 质量：压缩率越大，质量越低（10 -> 80，50 -> 40，100 -> 15）
            jpg_quality = max(15, 90 - compression_rate)
            if is_huge:
                jpg_quality = max(15, jpg_quality - 10)

            total_pages = len(doc)
            # 分批处理：每批渲染若干页后立刻并入目标文档并释放内存，
            # 避免一次性把全部页面图片堆积在内存中导致超大文件 OOM 崩溃
            batch_size = 5 if is_huge else 20
            target = fitz.open()
            for start in range(0, total_pages, batch_size):
                end = min(start + batch_size, total_pages)
                tmp_doc = fitz.open()
                for pi in range(start, end):
                    page = doc[pi]
                    try:
                        mat = fitz.Matrix(zoom, zoom)
                        pix = page.get_pixmap(matrix=mat, alpha=False)
                        img_bytes = pix.tobytes('jpeg', jpg_quality=jpg_quality)
                        rect = page.rect
                        new_page = tmp_doc.new_page(width=rect.width, height=rect.height)
                        new_page.insert_image(rect, stream=img_bytes)
                    except Exception:
                        # 单页渲染异常则保留原始页（不压缩该页），保证不丢内容
                        tmp_doc.insert_pdf(doc, from_page=pi, to_page=pi)
                target.insert_pdf(tmp_doc)
                tmp_doc.close()
                yield {
                    'type': 'progress',
                    'progress': 35 + int(end / max(1, total_pages) * 50),
                    'message': f'正在处理第 {end}/{total_pages} 页...'
                }
            target.save(b_path, garbage=4, deflate=True, clean=True)
            target.close()
            size_b = os.path.getsize(b_path)
            doc.close()
        else:
            doc.close()

        # 选择体积更小的方案
        if size_b is not None and (size_a is None or size_b < size_a):
            chosen_path = b_path
        else:
            chosen_path = a_path

        # 生成唯一输出文件名
        output_file = os.path.join(output_dir, f'{name_without_ext}_compressed.pdf')
        counter = 1
        while os.path.exists(output_file):
            output_file = os.path.join(output_dir, f'{name_without_ext}_compressed_{counter}.pdf')
            counter += 1

        yield {'type': 'progress', 'progress': 92, 'message': '正在写入文件...'}
        shutil.move(chosen_path, output_file)
        # 清理临时目录
        try:
            shutil.rmtree(tmp_dir, ignore_errors=True)
        except Exception:
            pass

        compressed_size = os.path.getsize(output_file)
        reduction = original_size - compressed_size
        reduction_pct = round(reduction / original_size * 100, 1) if original_size > 0 else 0

        yield {'type': 'progress', 'progress': 100, 'message': '压缩完成'}

        yield {
            'code': 0,
            'message': f'PDF 压缩成功！减小 {reduction_pct}%',
            'compressed_size': compressed_size,
            'original_size': original_size,
            'output_file': output_file,
            'reduction_pct': reduction_pct,
        }
    except Exception as e:
        yield {'code': 1, 'message': f'压缩失败: {str(e)}'}


# ===================== 新增：PDF 转图片 =====================

def pdf_to_images_op(
    input_file: str,
    output_dir: str,
    fmt: str = 'jpg',
    dpi: int = 150,
) -> Generator[dict, None, None]:
    """把 PDF 每一页渲染为图片（jpg/png），输出到 output_dir/{文件名}/ 子目录。"""
    yield {'type': 'progress', 'progress': 5, 'message': '正在验证输入...'}

    if not input_file or not os.path.isfile(input_file):
        yield {'code': 1, 'message': '输入文件不存在'}
        return
    if not output_dir or not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return
    if not input_file.lower().endswith('.pdf'):
        yield {'code': 1, 'message': '仅支持 .pdf 文件'}
        return

    fmt = (fmt or 'jpg').strip().lower()
    if fmt not in ('jpg', 'jpeg', 'png'):
        fmt = 'jpg'
    if fmt == 'jpeg':
        fmt = 'jpg'
    ext = fmt
    alpha = (fmt == 'png')

    try:
        import fitz  # PyMuPDF
    except ImportError:
        yield {'code': 1, 'message': '未安装 PyMuPDF，无法转换 PDF'}
        return

    try:
        file_name = os.path.basename(input_file)
        name_without_ext = os.path.splitext(file_name)[0]
        # 每个 PDF 单独放一个同名子目录，避免多文件时图片混在一起
        out_sub = os.path.join(output_dir, name_without_ext)
        os.makedirs(out_sub, exist_ok=True)

        doc = fitz.open(input_file)
        total_pages = len(doc)
        if total_pages == 0:
            doc.close()
            yield {'code': 1, 'message': 'PDF 没有任何页面'}
            return

        # zoom = dpi / 72；dpi 越大图片越清晰、体积越大
        zoom = max(0.5, dpi / 72.0)
        mat = fitz.Matrix(zoom, zoom)

        saved_files = []
        for i in range(total_pages):
            try:
                page = doc[i]
                pix = page.get_pixmap(matrix=mat, alpha=alpha)
                out_name = f"page_{i + 1}.{ext}"
                out_path = os.path.join(out_sub, out_name)
                pix.save(out_path)
                saved_files.append(out_path)
            except Exception as e:
                yield {'message': f"❌ 第 {i + 1}/{total_pages} 页转换失败 - {str(e)}"}
            progress = 10 + int((i + 1) / total_pages * 85)
            yield {
                'type': 'progress',
                'progress': progress,
                'message': f'正在转换第 {i + 1}/{total_pages} 页...'
            }

        doc.close()

        yield {'type': 'progress', 'progress': 100, 'message': '转换完成'}
        yield {
            'code': 0,
            'message': f'PDF 转图片成功！共生成 {len(saved_files)} 张图片',
            'page_count': len(saved_files),
            'output_dir': out_sub,
        }
    except Exception as e:
        yield {'code': 1, 'message': f'转换失败: {str(e)}'}


# ===================== 新增：图片批量压缩 =====================

def compress_image_op(
    input_file: str,
    output_dir: str,
    quality: int = 70,
    output_format: str = '',
) -> Generator[dict, None, None]:
    """压缩单张图片，支持保持原格式或转为 jpg/png/webp。"""
    yield {'type': 'progress', 'progress': 10, 'message': '正在处理...'}

    if not input_file or not os.path.isfile(input_file):
        yield {'code': 1, 'message': '输入文件不存在'}
        return
    if not output_dir or not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return

    quality = max(1, min(100, int(quality)))
    original_size = os.path.getsize(input_file)

    src_ext = os.path.splitext(input_file)[1].lower().lstrip('.')
    if output_format:
        out_fmt = output_format.strip().lower().lstrip('.')
    else:
        out_fmt = src_ext

    if out_fmt in ('jpg', 'jpeg'):
        save_format, out_ext_actual = 'JPEG', 'jpg'
    elif out_fmt == 'png':
        save_format, out_ext_actual = 'PNG', 'png'
    elif out_fmt == 'webp':
        save_format, out_ext_actual = 'WEBP', 'webp'
    else:
        # 未知/不支持的输出格式，按原格式处理
        save_format = 'JPEG' if src_ext in ('jpg', 'jpeg') else 'PNG'
        out_ext_actual = 'jpg' if src_ext in ('jpg', 'jpeg') else 'png'

    try:
        file_name = os.path.basename(input_file)
        name_without_ext = os.path.splitext(file_name)[0]
        out_name = f"{name_without_ext}_compressed.{out_ext_actual}"
        out_path = os.path.join(output_dir, out_name)
        counter = 1
        while os.path.exists(out_path):
            out_path = os.path.join(output_dir, f"{name_without_ext}_compressed_{counter}.{out_ext_actual}")
            counter += 1

        with Image.open(input_file) as im:
            im.load()
            # 需要 RGB 的格式（JPEG/WEBP）去掉透明通道，避免保存报错
            if save_format in ('JPEG', 'WEBP') and im.mode in ('RGBA', 'LA', 'P'):
                bg = Image.new('RGB', im.size, (255, 255, 255))
                if im.mode == 'P':
                    im = im.convert('RGBA')
                elif im.mode == 'LA':
                    im = im.convert('RGBA')
                bg.paste(im, mask=im.split()[-1] if im.mode == 'RGBA' else None)
                im = bg
            elif im.mode == 'P' and save_format == 'PNG':
                im = im.convert('RGBA')
            elif im.mode != 'RGB' and save_format == 'PNG':
                im = im.convert('RGBA')

            save_kwargs = {}
            if save_format in ('JPEG', 'WEBP'):
                save_kwargs['quality'] = quality
                save_kwargs['optimize'] = True
            else:
                save_kwargs['optimize'] = True

            im.save(out_path, format=save_format, **save_kwargs)

        compressed_size = os.path.getsize(out_path)
        reduction = original_size - compressed_size
        reduction_pct = round(reduction / original_size * 100, 1) if original_size > 0 else 0

        yield {'type': 'progress', 'progress': 100, 'message': '压缩完成'}
        yield {
            'code': 0,
            'message': f'图片压缩成功！减小 {reduction_pct}%',
            'compressed_size': compressed_size,
            'original_size': original_size,
        'output_file': out_path,
        'reduction_pct': reduction_pct,
    }
    except Exception as e:
        yield {'code': 1, 'message': f'压缩失败: {str(e)}'}


# ===================== 新增：PDF 转扫描件 =====================

def _scan_enhance_image(img, color, brightness, contrast, noise, blur, rotate, edge):
    """对单张已渲染的 RGB 图片施加扫描仪效果，返回 PIL.Image(RGB)。"""
    from PIL import ImageFilter, ImageEnhance

    # 1) 轻微旋转（模拟扫描仪进纸歪斜）
    if rotate:
        img = img.rotate(rotate, expand=True, fillcolor=(255, 255, 255))

    # 2) 灰度 / 彩色
    if color == 'gray':
        img = img.convert('L').convert('RGB')

    # 3) 对比度、亮度（以 50 为基准 = 原始）
    cf = max(0.0, contrast / 50.0)
    if cf != 1.0:
        img = ImageEnhance.Contrast(img).enhance(cf)
    bf = max(0.0, brightness / 50.0)
    if bf != 1.0:
        img = ImageEnhance.Brightness(img).enhance(bf)

    # 4) 轻微模糊（扫描柔化）
    radius = blur / 100.0 * 1.6
    if radius > 0.1:
        img = img.filter(ImageFilter.GaussianBlur(radius))

    # 5) 噪点 + 6) 边缘暗角（依赖 numpy，缺失则优雅跳过）
    try:
        import numpy as np
        arr = np.array(img).astype(np.int16)

        if noise > 0:
            sigma = noise / 100.0 * 22.0
            if sigma > 0:
                n = np.random.normal(0, sigma, arr.shape).astype(np.int16)
                arr = arr + n

        if edge > 0:
            h, w = arr.shape[:2]
            yy, xx = np.mgrid[0:h, 0:w]
            cx, cy = w / 2.0, h / 2.0
            dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
            maxd = np.sqrt(cx ** 2 + cy ** 2) or 1.0
            strength = (edge / 100.0) * 0.55
            mask = 1.0 - (dist / maxd) * strength
            arr = arr * mask[..., None]

        arr = np.clip(arr, 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
    except Exception:
        # numpy 不可用或处理异常：保留对比/亮度/模糊效果
        pass

    return img


def pdf_to_scan_op(
    input_file: str,
    output_dir: str,
    dpi: int = 200,
    color: str = 'gray',
    brightness: int = 50,
    contrast: int = 50,
    noise: int = 25,
    blur: int = 8,
    rotate: float = 0,
    edge: int = 25,
) -> Generator[dict, None, None]:
    """把 PDF 每一页渲染后施加扫描仪效果，重新合成扫描件风格的 PDF 并输出。"""
    yield {'type': 'progress', 'progress': 5, 'message': '正在验证输入...'}

    if not input_file or not os.path.isfile(input_file):
        yield {'code': 1, 'message': '输入文件不存在'}
        return
    if not output_dir or not os.path.isdir(output_dir):
        yield {'code': 1, 'message': '输出文件夹不存在'}
        return
    if not input_file.lower().endswith('.pdf'):
        yield {'code': 1, 'message': '仅支持 .pdf 文件'}
        return

    dpi = max(36, min(600, int(dpi)))
    color = 'gray' if color != 'color' else 'color'
    brightness = max(0, min(100, int(brightness)))
    contrast = max(0, min(100, int(contrast)))
    noise = max(0, min(100, int(noise)))
    blur = max(0, min(100, int(blur)))
    edge = max(0, min(100, int(edge)))
    try:
        rotate = float(rotate)
    except Exception:
        rotate = 0.0
    rotate = max(-15.0, min(15.0, rotate))

    original_size = os.path.getsize(input_file)
    yield {
        'type': 'file_info',
        'original_size': original_size,
        'message': f'原始文件大小: {original_size / 1024:.1f} KB'
    }

    try:
        import fitz  # PyMuPDF
    except ImportError:
        yield {'code': 1, 'message': '未安装 PyMuPDF，无法转换 PDF'}
        return

    try:
        import io
        import shutil
        import tempfile

        doc = fitz.open(input_file)
        total_pages = len(doc)
        if total_pages == 0:
            doc.close()
            yield {'code': 1, 'message': 'PDF 没有任何页面'}
            return

        zoom = dpi / 72.0
        mat = fitz.Matrix(zoom, zoom)

        file_name = os.path.basename(input_file)
        name_without_ext = os.path.splitext(file_name)[0]
        output_file = os.path.join(output_dir, f'{name_without_ext}_scanned.pdf')
        counter = 1
        while os.path.exists(output_file):
            output_file = os.path.join(output_dir, f'{name_without_ext}_scanned_{counter}.pdf')
            counter += 1

        tmp_dir = tempfile.mkdtemp(prefix='pdf_scan_')
        tmp_pdf = os.path.join(tmp_dir, 'scanned.pdf')

        out_doc = fitz.open()
        for i in range(total_pages):
            try:
                page = doc[i]
                pix = page.get_pixmap(matrix=mat, alpha=False)
                img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
                img = _scan_enhance_image(img, color, brightness, contrast, noise, blur, rotate, edge)

                buf = io.BytesIO()
                img.save(buf, format='JPEG', quality=88)
                img_bytes = buf.getvalue()

                # 用渲染分辨率反推回原始页面尺寸（点），保持页面几何一致
                w_pt = pix.width / zoom
                h_pt = pix.height / zoom
                new_page = out_doc.new_page(width=w_pt, height=h_pt)
                new_page.insert_image(fitz.Rect(0, 0, w_pt, h_pt), stream=img_bytes)
            except Exception:
                # 单页处理失败则保留原始页（不施加扫描效果），保证内容不丢
                out_doc.insert_pdf(doc, from_page=i, to_page=i)
            progress = 10 + int((i + 1) / total_pages * 85)
            yield {
                'type': 'progress',
                'progress': progress,
                'message': f'正在处理第 {i + 1}/{total_pages} 页...'
            }

        out_doc.save(tmp_pdf, garbage=4, deflate=True, clean=True)
        out_doc.close()
        doc.close()

        yield {'type': 'progress', 'progress': 97, 'message': '正在写入文件...'}
        shutil.move(tmp_pdf, output_file)
        try:
            shutil.rmtree(tmp_dir, ignore_errors=True)
        except Exception:
            pass

        scanned_size = os.path.getsize(output_file)
        yield {'type': 'progress', 'progress': 100, 'message': '转换完成'}
        yield {
            'code': 0,
            'message': f'已生成扫描件！共 {total_pages} 页',
            'page_count': total_pages,
            'output_file': output_file,
            'output_dir': output_dir,
            'compressed_size': scanned_size,
            'original_size': original_size,
        }
    except Exception as e:
        yield {'code': 1, 'message': f'转换失败: {str(e)}'}


def pdf_scan_preview_op(input_file, dpi=200, color='gray', brightness=50,
                        contrast=50, noise=25, blur=8, rotate=0, edge=25):
    """渲染 PDF 第一页并施加扫描效果，返回 base64 jpeg（供前端实时预览）。"""
    try:
        import fitz
        import io
        import base64

        if not input_file or not os.path.isfile(input_file):
            return {'code': 1, 'message': '文件不存在'}
        dpi = max(36, min(600, int(dpi)))
        color = 'gray' if color != 'color' else 'color'
        zoom = dpi / 72.0
        doc = fitz.open(input_file)
        if len(doc) == 0:
            doc.close()
            return {'code': 1, 'message': 'PDF 无页面'}
        # 预览降低分辨率以保证速度
        preview_zoom = min(zoom, 1.5)
        pix = doc[0].get_pixmap(matrix=fitz.Matrix(preview_zoom, preview_zoom), alpha=False)
        img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        img = _scan_enhance_image(img, color, brightness, contrast, noise, blur, rotate, edge)
        buf = io.BytesIO()
        img.save(buf, format='JPEG', quality=82)
        b64 = base64.b64encode(buf.getvalue()).decode('ascii')
        doc.close()
        return {'code': 0, 'preview': 'data:image/jpeg;base64,' + b64}
    except Exception as e:
        return {'code': 1, 'message': f'预览失败: {str(e)}'}
