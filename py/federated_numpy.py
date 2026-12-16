import math
import numpy as np

def relu(x): return np.maximum(0.0, x)

def softmax(z):
    z = z - np.max(z, axis=1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=1, keepdims=True)

def init_weights(seed=42):
    rng = np.random.default_rng(seed)
    return {
        "W1": rng.normal(0, math.sqrt(2.0 / 12), (12, 32)), "b1": np.zeros(32),
        "W2": rng.normal(0, math.sqrt(2.0 / 32), (32, 16)), "b2": np.zeros(16),
        "W3": rng.normal(0, math.sqrt(2.0 / 16), (16, 2)),  "b3": np.zeros(2),
    }

def forward(params, X):
    z1 = X @ params["W1"] + params["b1"]; a1 = relu(z1)
    z2 = a1 @ params["W2"] + params["b2"]; a2 = relu(z2)
    logits = a2 @ params["W3"] + params["b3"]
    probs = softmax(logits)
    return probs, (X, z1, a1, z2, a2)

def evaluate(params, X, y):
    probs, _ = forward(params, X)
    preds = np.argmax(probs, axis=1)
    acc = float(np.mean(preds == y))
    loss = float(-np.mean(np.log(np.clip(probs[np.arange(len(y)), y], 1e-8, 1.0))))
    return acc, loss

def make_non_iid_data(num_clients=5, samples_per_client=240, n_features=12, seed=42):
    rng = np.random.default_rng(seed)
    true_w = rng.normal(0, 1.2, (n_features,))
    true_b = -0.15
    clients = []
    for _ in range(num_clients):
        shift = rng.normal(0, 0.55, (n_features,))
        X = rng.normal(shift, 1.0, (samples_per_client, n_features))
        y = ((X @ true_w + true_b + rng.normal(0, 0.45, samples_per_client)) > 0).astype(int)
        clients.append((X, y))
    Xt = rng.normal(0, 1.15, (500, n_features))
    yt = ((Xt @ true_w + true_b) > 0).astype(int)
    return clients, (Xt, yt)

def run_fedavg(rounds=12, num_clients=5, local_epochs=2, noise_multiplier=0.08, clip_norm=1.5, secure_agg=True, seed=42):
    clients, (Xt, yt) = make_non_iid_data(num_clients=num_clients, seed=seed)
    global_p = init_weights(seed)
    rng = np.random.default_rng(seed + 7)
    history = []
    max_mask_residual = 0.0

    for rd in range(1, rounds + 1):
        deltas = []
        for Xc, yc in clients:
            lp = {k: v.copy() for k, v in global_p.items()}
            vel = {k: np.zeros_like(v) for k, v in lp.items()}
            n = len(Xc)
            for _ in range(local_epochs):
                perm = rng.permutation(n)
                for i in range(0, n, 32):
                    idx = perm[i:i+32]
                    xb, yb = Xc[idx], yc[idx]
                    probs, (X, z1, a1, z2, a2) = forward(lp, xb)
                    bs = len(xb)
                    dz3 = probs.copy(); dz3[np.arange(bs), yb] -= 1.0; dz3 /= bs
                    grads = {
                        "W3": a2.T @ dz3, "b3": dz3.sum(axis=0),
                    }
                    da2 = dz3 @ lp["W3"].T; dz2 = da2 * (z2 > 0)
                    grads["W2"] = a1.T @ dz2; grads["b2"] = dz2.sum(axis=0)
                    da1 = dz2 @ lp["W2"].T; dz1 = da1 * (z1 > 0)
                    grads["W1"] = X.T @ dz1; grads["b1"] = dz1.sum(axis=0)
                    for k in lp:
                        vel[k] = 0.5 * vel[k] + grads[k]
                        lp[k] -= 0.08 * vel[k]
            delta = {k: lp[k] - global_p[k] for k in global_p}
            # L2 Clip + Gaussian DP Noise
            total_norm = math.sqrt(sum(float(np.sum(delta[k]**2)) for k in delta)) + 1e-12
            scale = min(1.0, clip_norm / total_norm)
            sigma = noise_multiplier * clip_norm
            for k in delta:
                delta[k] = delta[k] * scale + rng.normal(0.0, sigma, delta[k].shape)
            deltas.append(delta)

        # Pairwise zero-sum Secure Aggregation masks
        if secure_agg and num_clients > 1:
            masks = [{k: np.zeros_like(global_p[k]) for k in global_p} for _ in range(num_clients)]
            for i in range(num_clients):
                for j in range(i + 1, num_clients):
                    for k in global_p:
                        r = rng.normal(0.0, 0.05, global_p[k].shape)
                        masks[i][k] += r
                        masks[j][k] -= r
            for i in range(num_clients):
                for k in global_p:
                    deltas[i][k] += masks[i][k]
            res = max(float(np.max(np.abs(sum(m[k] for m in masks)))) for k in global_p)
            max_mask_residual = max(max_mask_residual, res)

        for k in global_p:
            global_p[k] = global_p[k] + sum(d[k] for d in deltas) / num_clients

        acc, loss = evaluate(global_p, Xt, yt)
        history.append({"round": rd, "accuracy": round(acc * 100, 2), "loss": round(loss, 4)})

    approx_eps = round((math.sqrt(2 * rounds * math.log(1 / 1e-5)) / max(noise_multiplier, 1e-4)) * 0.15, 2) if noise_multiplier > 0 else float("inf")
    return {
        "history": history,
        "final_accuracy": history[-1]["accuracy"],
        "final_loss": history[-1]["loss"],
        "approx_epsilon": approx_eps if math.isfinite(approx_eps) else 999.0,
        "secure_agg_mask_residual": float(f"{max_mask_residual:.2e}"),
        "config": {"rounds": rounds, "num_clients": num_clients, "local_epochs": local_epochs, "noise_multiplier": noise_multiplier, "clip_norm": clip_norm, "secure_agg": secure_agg},
    }
