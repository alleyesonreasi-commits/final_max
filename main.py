from flask import Flask, send_from_directory, jsonify
from flask_cors import CORS
import os
from dotenv import load_dotenv

load_dotenv()


def create_app() -> Flask:
    app = Flask(__name__, static_folder="dist", static_url_path="")
    CORS(app, origins=["*"])

    from routes.meal_plan import meal_bp
    from routes.daily_feed import feed_bp
    from routes.rebalance import rebalance_bp
    from routes.chat import chat_bp
    from routes.pantry_scanner import scanner_bp
    from routes.grocery import grocery_bp
    from routes.vrat import vrat_bp
    from routes.profile import profile_bp
    from routes.voice import voice_bp
    from routes.demo import demo_bp
    from routes.feedback import feedback_bp

    for bp in [meal_bp, feed_bp, rebalance_bp, chat_bp,
               scanner_bp, grocery_bp, vrat_bp, profile_bp,
               voice_bp, demo_bp, feedback_bp]:
        app.register_blueprint(bp)

    @app.route("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "backend": "flask",
            "ai_provider": "google_gemini",
            "gemini": "configured" if os.getenv("GEMINI_API_KEY") else "MISSING",
            "supabase": "configured" if os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL") else "MISSING",
            "sarvam": "configured" if os.getenv("SARVAM_API_KEY") else "not_configured",
        })

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path):
        if path and os.path.exists(os.path.join(app.static_folder or "", path)):
            return send_from_directory(app.static_folder, path)
        if app.static_folder and os.path.exists(os.path.join(app.static_folder, "index.html")):
            return send_from_directory(app.static_folder, "index.html")
        return jsonify({
            "message": "ParivarSehat AI Backend is running",
            "health": "/api/health",
            "endpoints": [
                "/api/meal-plan/generate",
                "/api/meal-plan/latest",
                "/api/daily-feed",
                "/api/rebalance/log-and-adjust",
                "/api/chat/message",
                "/api/scan-pantry",
                "/api/grocery/perishables",
                "/api/grocery/item-provenance/<item>",
                "/api/vrat/types",
                "/api/vrat/rules/<type>",
                "/api/vrat/calendar",
                "/api/vrat/active",
                "/api/profile/family",
                "/api/profile/member",
            ],
        })

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5001))
    app.run(
        host="0.0.0.0",
        port=port,
        debug=os.environ.get("FLASK_ENV") == "development",
    )
