# MASQuant explained

[Open the interactive page](https://muxilgd.github.io/masquant-explained/) · [CVPR paper](https://openaccess.thecvf.com/content/CVPR2026/papers/Hu_MASQuant_Modality-Aware_Smoothing_Quantization_for_Multimodal_Large_Language_Models_CVPR_2026_paper.pdf) · [Authors' implementation](https://github.com/alibaba/EfficientAI/tree/main/masquant)

Group 10 built this independent course project to explain how a quantized multimodal layer can share its main weight matrix. The original paper is by Lulu Hu, Wenhu Xiao, Xin Chen, Xinhua Xu, Bowen Xu, Kun Li and Yongliang Tao (CVPR 2026, pp. 8707–8716).

## Explore offline

Open `index.html` directly in a modern browser. All charts, the animated surface, the DM Sans font and the 36-second silent video are local. The paper and repository links require an internet connection. There is no build step.

1. At four bits, change the vision multiplier from 1 to 64. Inspect the arithmetic for channel 2. The example isolates activation rounding.
2. Change the input modality. Only non-text tokens use an extra route through the low-rank factors.
3. Hold rank at six and switch from held-out to shifted inputs. Compare relative output errors. The distribution shift changes which approximation wins.
4. Switch model families in the published results. The accuracy and word error rate columns have opposite directions.

## Reproduce the CPU experiment

Run these commands from the directory containing this README. Tested with Python 3.12 and NumPy 2.3.5.

```sh
python -m pip install numpy==2.3.5
python experiment/run.py
```

The script generates 432 rows in [trials.csv](experiment/trials.csv) and rebuilds [results.js](experiment/results.js). Each chart entry contains rank, two means and two sample standard deviations (plain, whitened). All are in percentage units except rank. Small differences in the last decimals can occur across BLAS implementations.

- 12 independent seeds, 12 ranks, 3 splits. Each seed has a 64 × 64 random weight, 512 calibration tokens per modality and 512 new tokens per evaluation set. The shifted split resamples the six-factor vision mixing matrix.
- The script uses the scale initialization in Eq. 12 with no gradient updates. It implements the residual and whitening in Eqs. 22–25 and the two-branch inference equation in Eq. 29. Weights use symmetric per-output INT4 fake quantization. Fresh inputs use symmetric per-token INT8 fake quantization on the base path.
- The calibration check excludes activation rounding to test Theorem 2. It checks both the optimality inequality and the discarded singular value identity at every rank and seed.
- Rank-six mean relative output error on fresh tokens is 46.73% for plain SVD and 10.05% for whitened SVD. Under the chosen shift these become 47.68% and 55.31%. This controlled synthetic study cannot establish end-to-end accuracy or speed. The benchmark table comes directly from Tables 1 and 2 of the paper.

## Regenerate the video

```sh
python -m pip install "Pillow>=10" imageio-ffmpeg
python experiment/movie.py
```

The renderer reads the CSV and writes `assets/poster.png` and `assets/study.mp4`. All labels are embedded in the video. The interactive plots and method flow are in `app.js` and `style.css`. The schematic activation terrain is drawn procedurally by `terrain.js`.

DM Sans is included under the [SIL Open Font License](assets/OFL.txt). No weights, datasets or third-party video assets are redistributed.
