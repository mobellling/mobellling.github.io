# Android 签名

构建使用用户目录下的 .mobellsite/android/mobellsite.keystore 和 Windows DPAPI 保护的 storepass.dpapi。也可通过 MOBELLSITE_KEYSTORE 指定文件，并通过 MOBELLSITE_STORE_PASS 注入密码。脚本不会自动创建替代密钥。

升级 APK 必须使用原签名。DPAPI 文件仅适用于原 Windows 账户环境，请在独立的受保护位置保管密钥及对应密码。禁止将密钥或密码提交到 Git。
