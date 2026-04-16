import os
import io
import cv2
import numpy as np
from PIL import Image

try:
    import torch
    import torchvision.transforms as T
    from torchvision.models import mobilenet_v2, MobileNet_V2_Weights
    from sentence_transformers import SentenceTransformer
    AI_ENABLED = True
except ImportError:
    AI_ENABLED = False
    print("WARNING: PyTorch/SentenceTransformers not installed. Returning dummy embeddings.")

class SentinelAIEngine:
    def __init__(self):
        if not AI_ENABLED:
            return
        
        # Load lightweight Vision Model for Image/Video frames
        print("Loading MobileNetV2 Vision Model...")
        self.vision_model = mobilenet_v2(weights=MobileNet_V2_Weights.DEFAULT)
        self.vision_model.eval()
        self.vision_transform = T.Compose([
            T.Resize(256),
            T.CenterCrop(224),
            T.ToTensor(),
            T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])

        # Load lightweight NLP Model for Text/Articles
        print("Loading MiniLM NLP Model...")
        self.text_model = SentenceTransformer('all-MiniLM-L6-v2')

    def get_text_embedding(self, text: str) -> list[float]:
        """Extract semantic meaning of text as a 384-dimensional vector."""
        if not AI_ENABLED: return [0.0]*384
        embed = self.text_model.encode(text)
        return embed.tolist()

    def get_image_embedding(self, frame_bgr: np.ndarray) -> list[float]:
        """Extract deep visual features from a BGR OpenCV frame or image."""
        if not AI_ENABLED: return [0.0]*1000
        # Convert BGR to RGB PIL Image
        img_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(img_rgb)
        
        input_tensor = self.vision_transform(pil_img)
        input_batch = input_tensor.unsqueeze(0)
        
        with torch.no_grad():
            output = self.vision_model(input_batch)
            
        # Return as normalized list
        embedding = output[0].numpy()
        embedding = embedding / np.linalg.norm(embedding)
        return embedding.tolist()

# Singleton instance
ai_core = SentinelAIEngine()
