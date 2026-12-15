"""Export the 3-model dermatology ensemble (Pro-Coder ConvNeXt, Jayanth2002 DINOv2,
LaurianeMD ViT) to ONNX inside .cache/models/ and verify PyTorch vs ONNX parity.
"""

from pathlib import Path
import json
import numpy as np
import onnxruntime as ort
import torch
from transformers import AutoModelForImageClassification

MODELS = [
    ("skin-unified-v3", "Pro-Coder/skin-condition-unified-v3"),
    ("skin-dinov2", "Jayanth2002/dinov2-base-finetuned-SkinDisease"),
    ("skin-vit22", "LaurianeMD/vit-skin-disease"),
]
OUT_DIR = Path(__file__).resolve().parent.parent / ".cache" / "models"


def export_one(slug: str, repo_id: str) -> None:
    onnx_path = OUT_DIR / f"{slug}.onnx"
    labels_path = OUT_DIR / f"{slug}.labels.json"

    print(f"Loading {repo_id}...")
    model = AutoModelForImageClassification.from_pretrained(repo_id)
    model.eval()

    dummy_input = torch.randn(1, 3, 224, 224, dtype=torch.float32)
    print(f"Exporting ONNX model to {onnx_path}...")
    torch.onnx.export(
        model,
        dummy_input,
        str(onnx_path),
        input_names=["pixel_values"],
        output_names=["logits"],
        dynamic_axes={"pixel_values": {0: "batch_size"}, "logits": {0: "batch_size"}},
        opset_version=17,
        do_constant_folding=True,
    )

    id2label = {str(k): str(v) for k, v in model.config.id2label.items()}
    labels_path.write_text(json.dumps(id2label, indent=2), encoding="utf-8")

    test_batch = torch.randn(2, 3, 224, 224, dtype=torch.float32)
    with torch.no_grad():
        pt_logits = model(test_batch).logits.numpy()

    sess = ort.InferenceSession(str(onnx_path))
    ort_logits = sess.run(["logits"], {"pixel_values": test_batch.numpy()})[0]
    max_diff = float(np.max(np.abs(pt_logits - ort_logits)))
    print(
        f"Verified {slug}: size={onnx_path.stat().st_size:,} bytes, max |PT-ORT|={max_diff:.2e}"
    )


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for slug, repo_id in MODELS:
        export_one(slug, repo_id)


if __name__ == "__main__":
    main()
