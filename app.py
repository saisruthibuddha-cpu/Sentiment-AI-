import os
import pandas as pd
from flask import Flask, jsonify, request, render_template, send_file
from services.sentiment import analyze_sentiment
from datetime import datetime

app = Flask(__name__)

# Configure upload folder
UPLOAD_FOLDER = os.environ.get('UPLOAD_FOLDER', 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

@app.errorhandler(404)
def not_found_error(error):
    return jsonify({"error": "Resource not found"}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({"error": "Internal server error"}), 500

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/test")
def test():
    """Simple health check and model verification."""
    try:
        result = analyze_sentiment("This product is amazing!")
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/upload", methods=["POST"])
def upload_file():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    
    if file and file.filename.endswith('.csv'):
        # Ensure secure filename and path
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        original_filename = file.filename
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], f"{timestamp}_{original_filename}")
        file.save(filepath)
        
        # Process CSV
        try:
            df = pd.read_csv(filepath)
            if 'text' not in df.columns:
                return jsonify({"error": "CSV must have a 'text' column"}), 400
            
            results = []
            for text in df['text']:
                results.append(analyze_sentiment(str(text)))
            
            # Save results to a new CSV for download
            output_filename = f"results_{timestamp}.csv"
            output_path = os.path.join(app.config['UPLOAD_FOLDER'], output_filename)
            pd.DataFrame(results).to_csv(output_path, index=False)
            
            return jsonify({
                "results": results,
                "download_url": f"/download/{output_filename}"
            })
        except Exception as e:
            return jsonify({"error": str(e)}), 500
            
    return jsonify({"error": "Invalid file format. Please upload a CSV."}), 400

@app.route("/download/<filename>")
def download_file(filename):
    try:
        return send_file(os.path.join(app.config['UPLOAD_FOLDER'], filename), as_attachment=True)
    except FileNotFoundError:
        return jsonify({"error": "File not found"}), 404

if __name__ == "__main__":
    # Development server (Gunicorn uses 'app' directly)
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
