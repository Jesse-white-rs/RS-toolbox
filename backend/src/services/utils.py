import importlib.util
from pathlib import Path
from flask import Response
import sys
import os
import logging
import json
from typing import Callable, Any, Generator

UPLOAD_FOLDER = './uploads'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

# 配置日志
logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# 导入类
def import_class_from_file(file_path: str, class_name: str):
    try:
        file_path = Path(file_path)
        module_name = file_path.stem  # 获取文件名（不带扩展名）
        module_dir = str(file_path.parent)
        if module_dir not in sys.path:
            sys.path.append(module_dir)
        module = importlib.import_module(module_name)
        return getattr(module, class_name)
    except Exception as e:
        logger.error(f"导入类失败: {str(e)}")
        raise


def create_sse_response(generator):
    return Response(
        generator,
        mimetype='text/event-stream',
        headers={
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no'
        }
    )


yield_queue = []


def create_sse_generator(
        operation_name: str,
        operation_func: Callable[[], Any]
) -> Generator[bytes, None, None]:
    try:
        logger.info(f"开始{operation_name}操作")
        # 操作函数为生成器，每次 yield 一条 dict 消息
        for msg in operation_func():
            yield f"data: {json.dumps(msg, ensure_ascii=False)}\n\n".encode('utf-8')
    except Exception as e:
        logger.exception(f"{operation_name}时发生错误: {str(e)}")
        error_data = {'code': 1, 'message': f"{operation_name}时发生错误: {str(e)}"}
        yield f"data: {json.dumps(error_data, ensure_ascii=False)}\n\n".encode('utf-8')


def create_progress_task(
        task_name: str,
        op: Callable[[Callable[[str], None]], tuple[bool, str, Any]]
):
    return create_sse_response(create_sse_generator(task_name, op))
