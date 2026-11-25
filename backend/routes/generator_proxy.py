import os
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
import requests

INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")

def _internal_headers():
    return {"X-Internal-Token": INTERNAL_TOKEN}

bp = Blueprint('generator_proxy', __name__, url_prefix='/api/generator')

@bp.route('/primitives', methods=['GET'])
@jwt_required()
def list_primitives():
    """Проксирует запрос к генератору для получения списка примитивов."""
    try:
        # Передаем ВСЕ параметры, которые просит фронтенд
        query_string = request.query_string.decode('utf-8')
        url = f'http://generator:5001/primitives?{query_string}' if query_string else 'http://generator:5001/primitives'
        
        # Таймаут увеличен до 15 секунд, так как чтение 287 YAML занимает ~4 сек
        resp = requests.get(url, headers=_internal_headers(), timeout=15)
        resp.raise_for_status()
        return resp.content, resp.status_code, {'Content-Type': 'application/json'}
    except requests.exceptions.Timeout:
        return jsonify({'error': 'Generator timeout'}), 503
    except requests.exceptions.ConnectionError:
        return jsonify({'error': 'Generator service unavailable'}), 503
    except requests.exceptions.RequestException as e:
        return jsonify({'error': f'Generator error: {e}'}), 502

@bp.route('/create', methods=['POST'])
@jwt_required()
def create_scenario():
    data = request.get_json() or {}
    try:
        resp = requests.post('http://generator:5001/generate', json=data, headers=_internal_headers(), timeout=30)
        resp.raise_for_status()
        return resp.content, resp.status_code, {'Content-Type': 'application/json'}
    except requests.exceptions.Timeout:
        return jsonify({'error': 'Generator timeout'}), 503
    except requests.exceptions.ConnectionError:
        return jsonify({'error': 'Generator service unavailable'}), 503
    except requests.exceptions.RequestException as e:
        return jsonify({'error': f'Generator error: {e}'}), 502
