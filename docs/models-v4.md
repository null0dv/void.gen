# VOID FULL V4 模型下載

路徑以 `ComfyUI_windows_portable/ComfyUI/models/` 為起點。下載後保留表列檔名。自訂節點放到 `ComfyUI/custom_nodes/`，用 Portable 內建的 `python_embeded/python.exe` 安裝各節點文件指定的相依套件。完成後重啟 ComfyUI，在 VOID 按「更新模型」。

先裝 SDXL 跑一張圖，再依需要裝 Klein、Florence-2、Wan 及其他引擎。各組權重可分開安裝。下載前請確認顯卡、磁碟空間與模型授權。

**來源怎麼核實的（2026-12-16）：**
- 本機每個生圖模型和 LoRA 都算了 SHA-256，跟 HuggingFace 的 LFS 雜湊或 Civitai 版本的雜湊逐一比對。表裡列的都是雜湊完全相同的原始發布處。
- 兩欄的表是 Colab 安裝會自動下載的基本組。三欄的表是選用檔，要自己下載。
- 「存成」是 VOID 認的檔名。原檔名不一樣時，下載後要照「存成」改名。
- Civitai 有些檔案要登入才能下載。用指令下載時，在網址後面加 `&token=你的 API 金鑰`，金鑰不要寫進筆記。
- 找不到公開來源的檔案列在最後的「沒有公開來源」。

## SDXL · 文生圖、圖生圖

ComfyUI 內建。SDXL Base 可用來驗證安裝。

| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [sd_xl_base_1.0.safetensors](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors) | `checkpoints/` |

### SDXL 選用：其他 checkpoint

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [sd_xl_refiner_1.0.safetensors](https://huggingface.co/stabilityai/stable-diffusion-xl-refiner-1.0/resolve/main/sd_xl_refiner_1.0.safetensors) | `checkpoints/` | HuggingFace [stabilityai/stable-diffusion-xl-refiner-1.0](https://huggingface.co/stabilityai/stable-diffusion-xl-refiner-1.0) |
| [animeArtFlow_v60f_bakedVAE.fp16.safetensors](https://civitai.com/api/download/models/3365667?fileId=3253609) | `checkpoints/` | Civitai [RIN Anime ArtFlow Illustrious · v6.0](https://civitai.com/models/1523962?modelVersionId=3365667) |
| [H-D2A2b.fp16.safetensors](https://civitai.com/api/download/models/2635428?fileId=2523431) | `checkpoints/` | Civitai [Aüngir · H-D2A2b](https://civitai.com/models/1052681?modelVersionId=2635428) |
| [IllusioNR_v30f.safetensors](https://civitai.com/api/download/models/2771314?fileId=2657904) | `checkpoints/` | Civitai [RIN IllusioN-R NSFW Illustrious · v3.0](https://civitai.com/models/1604942?modelVersionId=2771314) |
| [illusioNR_v40fVAE.fp16.safetensors](https://civitai.com/api/download/models/3484042?fileId=3391458) | `checkpoints/` | Civitai [RIN IllusioN-R NSFW Illustrious · v4.0](https://civitai.com/models/1604942?modelVersionId=3484042) |
| [JANKUTrainedChenkinNoobai_v777.safetensors](https://civitai.com/api/download/models/2786084?fileId=2672243) | `checkpoints/` | Civitai [✨ JANKU Trained + Chenkin & NoobAI + RouWei Illustrious XL ✨ · v7.77](https://civitai.com/models/1277670?modelVersionId=2786084)，原檔名 `JANKU v7.777.safetensors` |
| [novaAnimeXL_ilV180.safetensors](https://civitai.com/api/download/models/2837020?fileId=2723189) | `checkpoints/` | Civitai [Nova Anime XL · IL v18.0](https://civitai.com/models/376130?modelVersionId=2837020)，原檔名 `NovaAnimeILV18.safetensors` |
| [ShiitakeMix_v2.safetensors](https://civitai.com/api/download/models/1570140?fileId=1470119) | `checkpoints/` | Civitai [Shiitake-Mix · v2.0](https://civitai.com/models/1066229?modelVersionId=1570140) |

### SDXL 選用：LoRA

SDXL／Illustrious 用的 LoRA，在 SDXL 模式的 LoRA 選單使用。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [(ILLU)FSThicc_-_Style_LoRA_.safetensors](https://civitai.com/api/download/models/3059910?fileId=2938521) | `loras/` | Civitai [FSThicc - Style LoRA · IL v4.0](https://civitai.com/models/2061456?modelVersionId=3059910) |
| [addDetailAesthetic_v20_32.safetensors](https://civitai.com/api/download/models/3223700?fileId=3105736) | `loras/` | Civitai [RIN Add Detail Aesthetic · v2.0](https://civitai.com/models/2096899?modelVersionId=3223700) |
| [aes_Stylemix.safetensors](https://civitai.com/api/download/models/2644085?fileId=2531930) | `loras/` | Civitai [aes_Stylemix · v1.0](https://civitai.com/models/2350884?modelVersionId=2644085)，原檔名 `checkpoint-e60_s600.safetensors` |
| [dmd2_sdxl_4step_lora.safetensors](https://huggingface.co/tianweiy/DMD2/resolve/main/dmd2_sdxl_4step_lora.safetensors) | `loras/` | HuggingFace [tianweiy/DMD2](https://huggingface.co/tianweiy/DMD2)；4 步加速 |
| [dmd2_sdxl_4step_lora_fp16.safetensors](https://huggingface.co/tianweiy/DMD2/resolve/main/dmd2_sdxl_4step_lora_fp16.safetensors) | `loras/` | HuggingFace [tianweiy/DMD2](https://huggingface.co/tianweiy/DMD2) |
| [Hyper-SDXL-2steps-lora.safetensors](https://huggingface.co/ByteDance/Hyper-SD/resolve/main/Hyper-SDXL-2steps-lora.safetensors) | `loras/` | HuggingFace [ByteDance/Hyper-SD](https://huggingface.co/ByteDance/Hyper-SD)；2 步加速 |
| [LCMTurboMix2fix.safetensors](https://civitai.com/api/download/models/246747?fileId=191882) | `loras/` | Civitai [LCM&TurboMix LoRA (Only 12MB, 8-step sampling Effect is superior to using LCM or Turbo alone!) · Euler a.fix](https://civitai.com/models/216190?modelVersionId=246747)，原檔名 `LCMTurboMix_Euler_A_fix.safetensors` |
| [NSFWFilterXL_animagine.safetensors](https://civitai.com/api/download/models/335071?fileId=265742) | `loras/` | Civitai [(N)SFW Filter / Slider / Tool LoRA XL (Animagine) · v1.0 Animagine](https://civitai.com/models/298301?modelVersionId=335071) |
| [NSFWFilter_illusXL_Incrs_v1.safetensors](https://civitai.com/api/download/models/1017934?fileId=923512) | `loras/` | Civitai [N/SFW Filter / Slider / Tool / Concept LoRA IllustriousXL · v1.0](https://civitai.com/models/909623?modelVersionId=1017934) |
| [pixel_art_v5.safetensors](https://civitai.com/api/download/models/537211?fileId=453823) | `loras/` | Civitai [Pixel Art Collection 像素艺术系列 XL · v5](https://civitai.com/models/482940?modelVersionId=537211) |

### SDXL 選用：自己訓練的 Nai 系列 LoRA

存放在主人的 HuggingFace **私人**倉庫 [nullllllllllll/void-nai-loras](https://huggingface.co/nullllllllllll/void-nai-loras)，要先用自己的帳號登入（或在網址請求帶 token）才下載得到。2026-12-16 上傳後讀回的 SHA-256 與本機相同。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [nai alpha mix .safetensors](https://huggingface.co/nullllllllllll/void-nai-loras/resolve/main/nai%20alpha%20mix%20.safetensors) | `loras/` | 自己訓練，私人雲端備份 |
| [Nai origen.safetensors](https://huggingface.co/nullllllllllll/void-nai-loras/resolve/main/Nai%20origen.safetensors) | `loras/` | 自己訓練，私人雲端備份 |
| [Nai_emul style.safetensors](https://huggingface.co/nullllllllllll/void-nai-loras/resolve/main/Nai_emul%20style.safetensors) | `loras/` | 自己訓練，私人雲端備份 |
| [Nai_Ferm style.safetensors](https://huggingface.co/nullllllllllll/void-nai-loras/resolve/main/Nai_Ferm%20style.safetensors) | `loras/` | 自己訓練，私人雲端備份 |

## FLUX.2 Klein 9B · 連續改圖

需要 [ComfyUI-GGUF](https://github.com/leejet/ComfyUI-GGUF)。

| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [flux-2-klein-9b-Q4_K_M.gguf](https://huggingface.co/unsloth/FLUX.2-klein-9B-GGUF/resolve/main/flux-2-klein-9b-Q4_K_M.gguf) | `diffusion_models/` |
| [qwen_3_8b_fp4mixed.safetensors](https://huggingface.co/Comfy-Org/Flux-2-Klein-9B/resolve/main/split_files/text_encoders/qwen_3_8b_fp4mixed.safetensors) | `text_encoders/` |
| [flux2-vae.safetensors](https://huggingface.co/Comfy-Org/Flux-2-Klein-9B/resolve/main/split_files/vae/flux2-vae.safetensors) | `vae/` |
| [klein9b-anything-to-real.safetensors](https://huggingface.co/WarmBloodAban/Flux2_Klein_Anything_to_Real_Characters/resolve/main/Flux2%20Klein%E5%8A%A8%E6%BC%AB%E8%BD%AC%E5%86%99%E5%AE%9E%E7%9C%9F%E4%BA%BA%20AnythingtoRealCharacters.safetensors) | `loras/` |

### Klein 選用

True V3 是 safetensors 微調版，用 UNETLoader 載入，建議 24 步。Klein 圖生圖 LoRA 的檔名要含 klein 才會出現在選單。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [Flux2-Klein-9B-True-V3-int8mixedrow.safetensors](https://huggingface.co/wikeeyang/Flux2-Klein-9B-True-V3/resolve/main/Flux2-Klein-9B-True-V3-int8mixedrow.safetensors) | `diffusion_models/` | HuggingFace [wikeeyang/Flux2-Klein-9B-True-V3](https://huggingface.co/wikeeyang/Flux2-Klein-9B-True-V3) |
| [klein9b-anime2real-v2.safetensors](https://civitai.com/api/download/models/2979147?fileId=2858723) | `loras/` | Civitai [\[Klein 9B\] Anime2Real (Anime to Real) · v2](https://civitai.com/models/2650091?modelVersionId=2979147)，原檔名 `anime2real_v2.safetensors` |

## Qwen Image 2.1 · 生圖與改圖

需要 ComfyUI-GGUF 及新版 ComfyUI 的 Qwen 編輯節點。

| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [qwen-image-2.1-UC-Q4_K_M.gguf](https://huggingface.co/KasugaiSakura/Qwen-Image-2.1-Uncensored-Abenzerps-GGUF/resolve/main/qwen-image-2.1-UC-Q4_K_M.gguf) | `diffusion_models/` |
| [qwen3vl_8b_int8_convrot.safetensors](https://huggingface.co/abenzerps/Qwen-Image-2.1-Uncensored-Quantized/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors) | `text_encoders/` |
| [qwen_image_2.1_vae_bf16.safetensors](https://huggingface.co/abenzerps/Qwen-Image-2.1-Uncensored-Quantized/resolve/main/vae/qwen_image_2.1_vae_bf16.safetensors) | `vae/` |

### Qwen 選用 LoRA

檔名要含 qwen 才會出現在 Qwen LoRA 選單。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [qwen21-t2r-v1.safetensors](https://civitai.com/api/download/models/3404257?fileId=3295418) | `loras/` | Civitai [Klein-9b-Turn2Real · Qwen2.1 v1.0](https://civitai.com/models/2406218?modelVersionId=3404257) |

## MOSS Image · 生圖與改圖

需要 [Comfyui-Moss-Image-T8](https://github.com/T8mars/Comfyui-Moss-Image-T8/tree/c045ac07e48b202d8f9df76992b8446c0cea663b)。

| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [moss-image-sft-bf16.safetensors](https://huggingface.co/t8star/Moss-Image-Comfy/resolve/f915fc11d561db1a01201ceeee555783f47adb5d/diffusion_models/moss-image-sft-bf16.safetensors) | `diffusion_models/` |
| [moss-image-qwen35-bf16.safetensors](https://huggingface.co/t8star/Moss-Image-Comfy/resolve/f915fc11d561db1a01201ceeee555783f47adb5d/text_encoders/moss-image-qwen35-bf16.safetensors) | `text_encoders/` |
| [moss-image-vae.safetensors](https://huggingface.co/t8star/Moss-Image-Comfy/resolve/f915fc11d561db1a01201ceeee555783f47adb5d/vae/moss-image-vae.safetensors) | `vae/` |

## Wan 2.2 · 圖片轉影片

需要 ComfyUI-GGUF。依照 [VOID 影片工作流](../mobile_motion_graph.json) 安裝其餘缺少的節點。

| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [wan2.2_i2v_high_noise_14B_Q3_K_S.gguf](https://huggingface.co/bullerwins/Wan2.2-I2V-A14B-GGUF/resolve/main/wan2.2_i2v_high_noise_14B_Q3_K_S.gguf) | `diffusion_models/` |
| [wan2.2_i2v_low_noise_14B_Q3_K_S.gguf](https://huggingface.co/bullerwins/Wan2.2-I2V-A14B-GGUF/resolve/main/wan2.2_i2v_low_noise_14B_Q3_K_S.gguf) | `diffusion_models/` |
| [umt5-xxl-encoder-Q3_K_S.gguf](https://huggingface.co/city96/umt5-xxl-encoder-gguf/resolve/main/umt5-xxl-encoder-Q3_K_S.gguf) | `text_encoders/` |
| [wan_2.1_vae.safetensors](https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan_2.1_vae.safetensors) | `vae/` |
| [wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors](https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors) | `loras/` |
| [wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors](https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/loras/wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors) | `loras/` |

## Florence-2 · 圖片轉文字

需要 [ComfyUI-Florence2](https://github.com/kijai/ComfyUI-Florence2/tree/9ece3de914214c5f581d725167bc9d0eeb0d1120)。下載同一版本的權重與設定檔。

| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [model.safetensors](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/model.safetensors) | `LLM/Florence-2-large/` |
| [config.json](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/config.json) | `LLM/Florence-2-large/` |
| [generation_config.json](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/generation_config.json) | `LLM/Florence-2-large/` |
| [preprocessor_config.json](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/preprocessor_config.json) | `LLM/Florence-2-large/` |
| [tokenizer.json](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/tokenizer.json) | `LLM/Florence-2-large/` |
| [tokenizer_config.json](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/tokenizer_config.json) | `LLM/Florence-2-large/` |
| [vocab.json](https://huggingface.co/microsoft/Florence-2-large/resolve/21a599d414c4d928c9032694c424fb94458e3594/vocab.json) | `LLM/Florence-2-large/` |

## Moody Moss · 選用

VAE 共用 Klein 的 `flux2-vae.safetensors`。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [moodyMossMixFreeDownload_v4125STEPSCFG3_fp8.safetensors](https://civitai.com/api/download/models/3449754?fileId=3349517) | `diffusion_models/` | Civitai [Moody Moss Mix (Free download 免费下载) · V4.1 25STEPS CFG3](https://civitai.com/models/3007871?modelVersionId=3449754)，原檔名 `Moody-Moss-Mix-V4.1_00001__clean-fp8.safetensors` |


| 下載檔案 | 放入 models 下的資料夾 |
| --- | --- |
| [qwen3.5_9b_w4a8_gptq.safetensors](https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/text_encoders/qwen3.5_9b_w4a8_gptq.safetensors) | `text_encoders/` |

## Z-Image Turbo · 文生圖

ComfyUI 內建節點。CFG 1，負向提示詞不作用。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [z_image_turbo_int8_convrot.safetensors](https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/diffusion_models/z_image_turbo_int8_convrot.safetensors) | `diffusion_models/` | HuggingFace [Comfy-Org/Z-Image-Turbo](https://huggingface.co/Comfy-Org/Z-Image-Turbo) |
| [qwen_3_4b_fp8_mixed.safetensors](https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/text_encoders/qwen_3_4b_fp8_mixed.safetensors) | `text_encoders/` | HuggingFace [Comfy-Org/Z-Image-Turbo](https://huggingface.co/Comfy-Org/Z-Image-Turbo) |
| [ae.safetensors](https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/vae/ae.safetensors) | `vae/` | HuggingFace [Comfy-Org/Z-Image-Turbo](https://huggingface.co/Comfy-Org/Z-Image-Turbo) |

## Chroma1-HD · 文生圖

ComfyUI 內建節點。只做文生圖與一般重畫，沒有 LoRA。VAE 跟 Z-Image 共用同一個 `ae.safetensors`。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [Chroma1-HD-fp8mixed.safetensors](https://huggingface.co/Comfy-Org/Chroma1-HD/resolve/main/split_files/diffusion_models/Chroma1-HD-fp8mixed.safetensors) | `diffusion_models/` | HuggingFace [Comfy-Org/Chroma1-HD](https://huggingface.co/Comfy-Org/Chroma1-HD) |
| [t5xxl_fp8_e4m3fn_scaled.safetensors](https://huggingface.co/comfyanonymous/flux_text_encoders/resolve/main/t5xxl_fp8_e4m3fn_scaled.safetensors) | `text_encoders/` | HuggingFace [comfyanonymous/flux_text_encoders](https://huggingface.co/comfyanonymous/flux_text_encoders) |
| [ae.safetensors](https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/vae/ae.safetensors) | `vae/` | HuggingFace [Comfy-Org/Z-Image-Turbo](https://huggingface.co/Comfy-Org/Z-Image-Turbo) |

## Anima · 動漫生圖

ComfyUI 內建節點。`diffusion_models/` 裡檔名含 anima 的主模型都會列在模型選單。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [anima-turbo-v1.1.safetensors](https://huggingface.co/circlestone-labs/Anima/resolve/main/split_files/diffusion_models/anima-turbo-v1.1.safetensors) | `diffusion_models/` | HuggingFace [circlestone-labs/Anima](https://huggingface.co/circlestone-labs/Anima) |
| [Anitional-anima-v01-int8c.safetensors](https://huggingface.co/nagarago/anitional/resolve/main/files/Anitional-v01-int8c.safetensors) | `diffusion_models/` | HuggingFace [nagarago/anitional](https://huggingface.co/nagarago/anitional)，原檔名 `Anitional-v01-int8c.safetensors` |
| [FlanimeAnima_v20.safetensors](https://civitai.com/api/download/models/3479683?fileId=3385889) | `diffusion_models/` | Civitai [RIN Flanime Anima · v2.0](https://civitai.com/models/2713283?modelVersionId=3479683) |
| [miaomiaoHarem_anima16.safetensors](https://civitai.com/api/download/models/3248362?fileId=3131298) | `diffusion_models/` | Civitai [MiaoMiao Harem · Anima_1.6](https://civitai.com/models/934764?modelVersionId=3248362)，原檔名 `MiaoMiao Harem _Anima_1.6.safetensors` |
| [qwen_3_06b_base.safetensors](https://huggingface.co/circlestone-labs/Anima/resolve/main/split_files/text_encoders/qwen_3_06b_base.safetensors) | `text_encoders/` | HuggingFace [circlestone-labs/Anima](https://huggingface.co/circlestone-labs/Anima) |
| [qwen_image_vae.safetensors](https://huggingface.co/circlestone-labs/Anima/resolve/main/split_files/vae/qwen_image_vae.safetensors) | `vae/` | HuggingFace [circlestone-labs/Anima](https://huggingface.co/circlestone-labs/Anima) |

### Anima LoRA

檔名要含 anima 才會出現在 ANIMA LORA 選單。SDXL 的 LoRA 不能套在 Anima 上。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [anima-turbo-lora-v0.2.safetensors](https://civitai.com/api/download/models/2979642?fileId=2859181) | `loras/` | Civitai [Anima Turbo LoRA · v0.2](https://civitai.com/models/2560840?modelVersionId=2979642) |
| [anima-base-1-masterpiece-v51.safetensors](https://civitai.com/api/download/models/2961717?fileId=2841058) | `loras/` | Civitai [Aesthetic Quality Modifiers - Masterpiece · v5.1 \[anima-base-1\]](https://civitai.com/models/929497?modelVersionId=2961717) |
| [anima-preview-3-masterpieces-v5.safetensors](https://civitai.com/api/download/models/2905490?fileId=2783208) | `loras/` | Civitai [Aesthetic Quality Modifiers - Masterpiece · v5.0 \[anima-preview-3\]](https://civitai.com/models/929497?modelVersionId=2905490) |
| [anima-base-1-light-concepts-v31.safetensors](https://civitai.com/api/download/models/2952873?fileId=2832150) | `loras/` | Civitai [Light Concepts · v3.1 \[anima-base-1\]](https://civitai.com/models/2459979?modelVersionId=2952873) |
| [anima-base-1-sky02-Bv1.0.safetensors](https://civitai.com/api/download/models/3386883?fileId=3275768) | `loras/` | Civitai [sky02 Light and shadow Style \[Anima/MOSS\] · Bv1.0](https://civitai.com/models/2652568?modelVersionId=3386883)，原檔名 `sky02Bv1.safetensors` |
| [anima-cinematicSoftAnime_v1.safetensors](https://civitai.com/api/download/models/3014426?fileId=2893862) | `loras/` | Civitai [Cinematic Soft Anime Style · V1](https://civitai.com/models/2684647?modelVersionId=3014426)，原檔名 `cinematicSoftAnime_v1.safetensors` |
| [anima-Zaey_PainterlyDrawing_v1.safetensors](https://civitai.com/api/download/models/3222396?fileId=3104388) | `loras/` | Civitai [Zaey Painterly Drawing Style · Anima_v1.0](https://civitai.com/models/2853342?modelVersionId=3222396)，原檔名 `Zaey_PainterlyDrawing_v1.safetensors` |
| [animapre2_MOE-000041v.safetensors](https://civitai.com/api/download/models/2788417?fileId=2674496) | `loras/` | Civitai [MoE style / Anima-Preview · v1.0](https://civitai.com/models/2480127?modelVersionId=2788417) |
| [bvga_c0re_anima_v2_rank96.safetensors](https://civitai.com/api/download/models/3399194?fileId=3289549) | `loras/` | Civitai [Core :: bvga Style · Anima v2.0](https://civitai.com/models/2433005?modelVersionId=3399194) |
| [SimpleAnima.safetensors](https://civitai.com/api/download/models/2975440?fileId=2855160) | `loras/` | Civitai [SimpleAnima · v1.0](https://civitai.com/models/2649872?modelVersionId=2975440) |
| [kanzarin_v1_step1500.safetensors](https://civitai.com/api/download/models/2980620?fileId=2860210) | `loras/` | Civitai [\[Anima & SDXL\] Artist Style: kanzarin/カンザリン · v1.0-anima-base1](https://civitai.com/models/1793178?modelVersionId=2980620)；檔名不含 anima，不會出現在 ANIMA LORA 選單，要用時改名加上 anima |

## Krea 2／DesireX · 文生圖

文字編碼器與 VAE 見下方「其他選用資源」的 DesireX 一項。

| 存成 | 放入 models 下的資料夾 | 來源 |
| --- | --- | --- |
| [Krea-2-Turbo-Q4_K_M.gguf](https://huggingface.co/Abiray/Krea-2-Turbo-GGUF/resolve/main/Krea-2-Turbo-Q4_K_M.gguf) | `diffusion_models/` | HuggingFace [Abiray/Krea-2-Turbo-GGUF](https://huggingface.co/Abiray/Krea-2-Turbo-GGUF) |
| [BSS_DesireX3_Q4_K_M.gguf](https://civitai.com/api/download/models/3411639?fileId=3306990) | `diffusion_models/` | Civitai [\[BSS\] - DesireX - \[Krea2\] · X3](https://civitai.com/models/2945475?modelVersionId=3411639)，Civitai 標示 SHA-256 `753981cf…97f4`；本機沒有這個檔案，沒有實際比對 |

## 其他選用資源

- **WD14 標籤辨識** 安裝節點並依其說明取得權重。[ComfyUI-WD14-Tagger](https://github.com/pythongosssss/ComfyUI-WD14-Tagger)
- **Klein 寫實 LoRA** 部分圖生圖模式需要 `klein9b-anything-to-real.safetensors`，放入 `loras/`。來源已核實：HuggingFace `WarmBloodAban/Flux2_Klein_Anything_to_Real_Characters`，原檔名 `Flux2 Klein动漫转写实真人 AnythingtoRealCharacters.safetensors`，SHA-256 `157dbf28b72e53b2645dd57ad5974e10d2e4c8166d066d077063d008279d8c80`，下載後改名。已列入上方 Klein 表格。
- **DesireX** 主權重見上方「Krea 2／DesireX」。搭配 [文字編碼器](https://huggingface.co/Comfy-Org/Krea-2/resolve/main/text_encoders/qwen3vl_4b_fp8_scaled.safetensors) 放到 `text_encoders/`、[VAE](https://huggingface.co/Comfy-Org/Krea-2/resolve/main/vae/qwen_image_vae.safetensors) 放到 `vae/`。
- **個人 LoRA** 依配方需求另行取得，放到 `loras/`。有登入或授權要求時，請在模型發布頁完成。

## 沒有公開來源

下面這些本機檔案沒有公開下載處：有的是自己做的，有的用雜湊和檔名在 Civitai、HuggingFace 都查不到。自己訓練的 Nai 系列已備份到私人雲端，見上方 SDXL 選用。要保留就自己備份，別刪。

| 本機檔案 | 放入 | 查到的線索 |
| --- | --- | --- |
| `ZILv35-hy8-s2_00001_.safetensors` | `checkpoints/` | 在 ComfyUI 自己合成的：`ZILv35-CKNB-DS-mix2` 燒進 Hyper-SDXL 8 步 LoRA。沒有下載來源 |
| `Kodo's Test models-OH-A3a.fp16.safetensors` | `checkpoints/` | 命名跟 Civitai 作者 Kodokuna 的 [Aüngir](https://civitai.com/models/1052681) 系列一樣，但這個版本沒有公開發布 |
| `hyper-sdxl-12.1-045-055-.safetensors` | `loras/` | 檔名像自己調過強度的 Hyper-SDXL 合成，查不到原檔 |
| `flat++.safetensors` | `loras/` | SDXL LoRA，大小都是 256,056,360 bytes，同一套訓練設定；Civitai 雜湊查不到 |
| `Shiguretau.safetensors` | `loras/` | SDXL LoRA，大小都是 256,056,360 bytes，同一套訓練設定；Civitai 雜湊查不到 |
| `Stocking Meow_Nai V0.safetensors` | `loras/` | SDXL LoRA，大小都是 256,056,360 bytes，同一套訓練設定；Civitai 雜湊查不到 |
| `[ao3 style  Illustrious-XL].safetensors` | `loras/` | SDXL LoRA，大小都是 256,056,360 bytes，同一套訓練設定；Civitai 雜湊查不到 |
| `ଘ Kaibashira ଓ.safetensors` | `loras/` | SDXL LoRA，大小都是 256,056,360 bytes，同一套訓練設定；Civitai 雜湊查不到 |
| `ଘ ShibaNSFW ଓ.safetensors` | `loras/` | SDXL LoRA，大小都是 256,056,360 bytes，同一套訓練設定；Civitai 雜湊查不到 |
