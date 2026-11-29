from gevent import monkey
monkey.patch_all()
import os
from datetime import timedelta
from flask import Flask, jsonify
from dotenv import load_dotenv
load_dotenv()
from sqlalchemy import text
from extensions import db, cache, migrate, jwt, limiter, token_redis

# Blueprints
from routes.auth import bp as auth_bp
from routes.flashcards import bp as flashcards_bp
from routes.exercises import bp as exercises_bp
from routes.commands import bp as commands_bp
from routes.analytics import bp as analytics_bp
from routes.man import bp as man_bp
from routes.sandbox import bp as sandbox_bp
from routes.learning_paths import bp as learning_paths_bp
from routes.daily_challenge import bp as daily_bp
from routes.production_day import bp as production_day_bp
from routes.generator_proxy import bp as generator_proxy_bp
from tutor import tutor_bp
from routes.investigations import bp as investigations_bp
from routes.guilds import bp as guilds_bp
from routes.multiplayer import bp as multiplayer_bp
from routes.findings import findings_bp
from prometheus_flask_exporter import PrometheusMetrics
app = Flask(__name__)
from werkzeug.middleware.proxy_fix import ProxyFix

app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
# Включаем стандартный /metrics от prometheus_flask_exporter
metrics = PrometheusMetrics(app)

# Конфигурация
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL')
if not app.config['SQLALCHEMY_DATABASE_URI']:
    raise RuntimeError('DATABASE_URL не задан в окружении')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY')
if not app.config['JWT_SECRET_KEY']:
    raise RuntimeError('JWT_SECRET_KEY не задан в окружении')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(minutes=30)
app.config['JWT_REFRESH_TOKEN_EXPIRES'] = timedelta(days=7)
app.config['CACHE_TYPE'] = 'redis'
app.config['CACHE_REDIS_URL'] = 'redis://redis:6379/0'
app.config['CACHE_KEY_PREFIX'] = 'linux_mastery_'
app.config['GENERATED_PRIMITIVES_DIR'] = os.path.join(os.path.dirname(__file__), 'generated_primitives')

# Инициализация расширений
db.init_app(app)
cache.init_app(app)
jwt.init_app(app)

# Включаем проверку чёрного списка для refresh-токенов
app.config['JWT_BLACKLIST_ENABLED'] = True
app.config['JWT_BLACKLIST_TOKEN_CHECKS'] = ['refresh']

@jwt.token_in_blocklist_loader
def check_if_token_in_blacklist(jwt_header, jwt_payload):
    jti = jwt_payload['jti']
    return token_redis.exists(f"blacklist:{jti}") == 1

# Явно указываем, что эндпоинт prometheus_metrics не должен ограничиваться лимитами
app.config['RATELIMIT_EXEMPT_ENDPOINTS'] = ['prometheus_metrics']
limiter.init_app(app)

# Дополнительная гарантия: если view-функция уже зарегистрирована, применим exempt напрямую
if 'prometheus_metrics' in app.view_functions:
    app.view_functions['prometheus_metrics'] = limiter.exempt(
        app.view_functions['prometheus_metrics']
    )

migrate.init_app(app, db)

# Blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(flashcards_bp)
app.register_blueprint(exercises_bp)
app.register_blueprint(commands_bp)
app.register_blueprint(analytics_bp)
app.register_blueprint(man_bp)
app.register_blueprint(sandbox_bp)
app.register_blueprint(learning_paths_bp)
app.register_blueprint(daily_bp)
app.register_blueprint(production_day_bp)
app.register_blueprint(generator_proxy_bp)
app.register_blueprint(tutor_bp)
app.register_blueprint(investigations_bp)
app.register_blueprint(guilds_bp)
app.register_blueprint(multiplayer_bp)
app.register_blueprint(findings_bp)
@app.route('/ping')
@limiter.exempt
def ping():
    return jsonify({'message': 'pong'})

@app.route('/api/health')
@limiter.exempt
def health():
    status = {
        'status': 'healthy',
        'version': '1.1.0',
        'storage': 'postgresql',
        'db': 'ok',
        'redis': 'ok'
    }
    code = 200
    try:
        db.session.execute(text('SELECT 1'))
    except Exception:
        status['db'] = 'fail'
        status['status'] = 'unhealthy'
        code = 503
    try:
        token_redis.ping()
    except Exception:
        status['redis'] = 'fail'
        status['status'] = 'unhealthy'
        code = 503
    return jsonify(status), code

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
