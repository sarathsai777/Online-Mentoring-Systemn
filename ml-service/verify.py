import sys

try:
    from flask_cors import CORS
    import flask
    import dotenv
    print('Flask and related modules imported successfully.')
except Exception as e:
    print(f'Failed to import Flask modules: {e}')
    sys.exit(1)

try:
    import torch
    print('Torch imported successfully.')
except Exception as e:
    print(f'Torch import failed: {e}\nPlease install CPU-only torch: pip install torch --index-url https://download.pytorch.org/whl/cpu')
    sys.exit(1)

try:
    from transformers import pipeline
    print('Transformers imported successfully.')
except Exception as e:
    print(f'Failed to import Transformers: {e}')
    sys.exit(1)
