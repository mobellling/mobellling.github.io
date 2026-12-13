---
publishDate: 2026-12-06T10:00:00Z
author: Mobell
title: RTX 5060？游戏党的福音，程序员的噩梦——Linux初尝试，被显卡折磨的一晚
excerpt: 成功在物理机上装完 Linux，开心启动，结果屏幕一片黑。按 `Ctrl+Alt+F3` 切换tty，没反应。怎么办？对于一个Linux纯小白来说，这无疑是噩梦的，但是，咱都装Linux了，还怕折腾吗？这篇记录我和龙女大人怎么一路查到显卡驱动冲突，最后拔掉 HDMI 也能直接进桌面。
image: /images/blog/152028867_p0_master1200.webp
imagePosition: '50% 5%'
imageFit: cover
imageAlt: 橙发猫耳女孩趴在桌边
category: Host
tags:
  - linux
  - nvidia
  - 显卡
  - 黑屏
---


我的机器是华硕笔记本，装着 Intel Raptor Lake-S UHD 核显和 RTX 5060 Laptop GPU（`10de:2d59`）。系统是 Kali Rolling，桌面用 Xfce、Xorg 和 LightDM。排查时从 `7.1.5+kali-amd64` 升到了 `7.2.15+kali-amd64`。

## 先救回一个能用的桌面

在第一次黑屏时，我先按了 `Ctrl+Alt+F3`，想绕过桌面切到文字终端。按键没有反应，于是改从 GRUB 指定启动方式。

1. 重启，等 GRUB 的启动菜单出现，用方向键选中 **Kali GNU/Linux**。先不要按回车，按 `e`。
2. 找到以 `linux` 开头的那一行。长行可能在屏幕上折成两行，把光标移到这一整行的实际末尾。保留 `root=...` 和其他原有内容，删掉这一行的 `quiet`、`splash`（如果有），这样可以看到启动日志。
3. 在末尾留一个空格，追加下面两个参数。

```text
nomodeset systemd.unit=multi-user.target
```

按 `Ctrl+X` 启动后，我终于看到了文字登录提示。进去查 LightDM 和系统的默认启动目标：

```bash
systemctl get-default
systemctl status display-manager --no-pager -l
```

屏幕出现 `login:` 后，输入安装时创建的用户名，再输密码。输密码时终端不会回显字符，输完直接按回车。两条命令里，第一条看日常开机默认进入哪里，第二条看图形登录服务在**当次启动**的状态。

默认目标是 `graphical.target`，LightDM 也已经启用。这一次显示 `inactive` 是因为我指定了文字模式。下一轮只加 `nomodeset`，桌面就出来了。GRUB 里按 `e` 做的编辑只影响当次启动，后面每次测试失败，我都能用这一招回来。

下一轮仍然从 GRUB 按 `e` 进入编辑。这次行尾只留 `nomodeset`，如果看到 `systemd.unit=multi-user.target` 就删掉，再按 `Ctrl+X`。这样可以测试图形界面在绕过常规显卡模式设置后能不能起来，也给后面的排查留了一个可用入口。

## 外屏能用，把问题缩小到了内屏

### 测试只屏蔽 nouveau

有了应急入口之后，我开始一次只改一个条件。重启到 GRUB，按 `e`，把 `linux` 行末尾的临时参数换成 `module_blacklist=nouveau`，确保没有 `nomodeset` 和文字模式参数，然后按 `Ctrl+X` 启动。屏幕最后留下的是几行 `wlan0` 连接日志，看到这些字也不能推断是 Wi-Fi 让桌面起不来。我在文字终端查了 LightDM 和内核日志。

一开始我试过只屏蔽 `nouveau`。当时 NVIDIA 模块还没装，Intel 的 `i915` 又报 `failed to retrieve link info, disabling eDP`。Xorg 随后报了 framebuffer 和 BusID 相关错误，LightDM 反复启动失败。

我用 `tail -n 60 /var/log/lightdm/x-0.log` 看 Xorg 的报错，再用 `tail -n 40 /var/log/lightdm/lightdm.log` 对照进程退出的时间。第一份日志里有 `Cannot run in framebuffer mode. Please specify busIDs for all framebuffer devices`，第二份显示 X server 启动后退出，LightDM 随即关掉登录界面。这解释了屏蔽驱动的那一次为什么没有桌面。直接照报错写 BusID，并不能让缺失的显示输出出现。

### 对照正常启动，并测试关闭 Xorg 加速

接着重启，在 GRUB 直接选 Kali，不加临时参数。黑屏时切不出文字终端，我就再次用 `nomodeset` 启动，读取紧接着上一次的内核日志。正常启动时，`nouveau` 确实初始化了 RTX 5060，日志里还有 `nouveaudrmfb (fb0) is primary device`。Intel 那边仍然报了 eDP 链路错误。

对照正常启动的日志，情况却不一样。LightDM 能启动登录界面，Xorg 也读到了内屏的 EDID 和 `2560×1600` 模式。关掉 NVIDIA 一侧的 Xorg 加速后，内屏只有背光，仍然没有画面。BIOS 里也没有找到显卡切换选项。接上 HDMI 之后，外屏能用，`xrandr` 还显示内屏已连接并分配了分辨率。系统识别到面板，实际能不能显示画面，得分别验证。

关闭 Xorg 加速的操作也记在这里。这是当时做过的一项**未解决黑屏的测试**。用 `nomodeset` 进桌面后新建一个只匹配 `nouveau` 的配置文件：

```bash
sudo mkdir -p /etc/X11/xorg.conf.d
sudo tee /etc/X11/xorg.conf.d/90-nouveau-no-accel.conf >/dev/null <<'EOF'
Section "OutputClass"
    Identifier "Nouveau without Xorg acceleration"
    MatchDriver "nouveau"
    Driver "modesetting"
    Option "AccelMethod" "none"
EndSection
EOF
```

保存后重启，在 GRUB 直接选 Kali。结果背光能亮，面板上还是没有内容。我再用 `nomodeset` 进桌面，执行 `sudo rm -f /etc/X11/xorg.conf.d/90-nouveau-no-accel.conf`，撤掉刚刚创建的测试文件。

### 用外屏检查内屏状态

插上 HDMI 能看到桌面时，可以直接在 Xfce 终端运行 `xrandr --query`。内屏接口通常以 `eDP` 开头。我的内屏不仅是 `connected`，同一行还带了分辨率。要是这一行只有 `connected`，下面列着可用模式，就需要再看输出有没有启用。模式列表里的 `*` 标记当前模式。

也可以在 **设置 → 显示** 里选中内屏，在保持 HDMI 启用的情况下，试列表里已有的 60 Hz 或较低分辨率。我们当时讨论过这一步，但没有记录切换后能恢复。最终使内屏恢复的是后面的驱动接管测试。

这几轮主要靠以下命令交叉对照：

```bash
sudo journalctl -b -u lightdm --no-pager -n 60
sudo journalctl -b -k --no-pager | grep -Ei 'drm|i915|eDP|nouveau|nvidia'
sudo tail -n 60 /var/log/lightdm/x-0.log
xrandr --query
```

如果已经用 `nomodeset` 重启进桌面，可以把 `journalctl` 的 `-b` 换成 `-b -1`，查看紧接着上一次启动的日志。

## 驱动装上了，显卡却还是用nouveau 

### 准备新内核、头文件和安装包

我先在能显示的桌面联网刷新索引，查看候选包和当前内核头文件：

```bash
sudo apt update
apt-cache policy nvidia-driver nvidia-open-kernel-dkms "linux-headers-$(uname -r)"
```

看到 550 且找不到匹配头文件后，先用模拟安装看 APT 打算做哪些变更：

```bash
apt-cache policy linux-image-amd64 linux-headers-amd64
apt-get -s install linux-image-amd64 linux-headers-amd64
sudo apt install linux-image-amd64 linux-headers-amd64
```

模拟安装与正式安装是两步。看清会装入同版本的内核和头文件，并确认旧内核没有被移除，再执行第三行。装完重启，可以在 GRUB 的 **Advanced options for Kali GNU/Linux** 里确认选择了新内核。正常启动仍黑时，在新内核的菜单项上临时加 `nomodeset`，进去用以下命令核对：

```bash
uname -r
ls -ld "/lib/modules/$(uname -r)/build"
test -f "/lib/modules/$(uname -r)/build/Makefile" && echo "内核头文件可用"
```

当时我配置的清华镜像只给出了 `550.163.01-6`，也找不到旧内核的匹配头文件。我装好配套的内核和头文件，确认 Makefile 存在。升级后内屏依旧黑，但安装 NVIDIA 内核模块需要的头文件已经就绪。

### 进入文字模式安装 NVIDIA 620.70.06

先在桌面把编译工具和安装包准备好：

```bash
sudo apt install build-essential dkms wget
cd ~
wget https://download.nvidia.com/XFree86/Linux-x86_64/620.70.06/NVIDIA-Linux-x86_64-620.70.06.run
```

下载完保存手头的工作，重启到 GRUB，选新内核按 `e`。在 `linux` 行尾确保有 `nomodeset systemd.unit=multi-user.target`，按 `Ctrl+X`。出现文字登录提示后用普通用户登录，再执行下方的安装命令。这样 `~` 指向刚才下载文件的用户目录。安装器询问注册 DKMS 时选 **Yes**，询问 32 位兼容库和运行 `nvidia-xconfig` 时都选 **No**。如果安装器在编译或模块签名阶段报错，可以用 `sudo tail -n 60 /var/log/nvidia-installer.log` 查看具体失败位置。

我用 NVIDIA 官方的 **620.70.06** 安装包，进文字模式选了开放内核模块。安装器里的 32 位兼容库跳过，DKMS 选注册，Xorg 配置交给系统自动识别。以下是当时的安装命令和对应的官方支持列表。

```bash
sudo sh ~/NVIDIA-Linux-x86_64-620.70.06.run --kernel-module-type=open
```

[620.70.06 支持的 GPU 列表](https://download.nvidia.com/XFree86/Linux-x86_64/620.70.06/README/supportedchips.html)

### 区分模块已安装和显卡已绑定

测试时我从 GRUB 的 `linux` 行临时去掉 `nomodeset`，然后用 HDMI 进入桌面。在外屏终端可以先用 `cat /proc/cmdline` 确认本次启动参数，再查驱动。

装完一重启，还是黑。用外屏打开终端，`nvidia-smi` 也说无法和 NVIDIA 驱动通信。真正把问题说清楚的是这三条：

```bash
lspci -nnk -s 01:00.0
modinfo -F version nvidia
sudo journalctl -b -k --no-pager | grep -Ei 'NVRM|nouveau|nvidia'
```

`modinfo` 能查到 620.70.06，`lspci` 却显示 `Kernel driver in use: nouveau`。内核日志里还有一句：

```text
NVRM: GPU 0000:01:00.0 is already bound to nouveau.
```

到这里就知道为什么重装驱动没用：模块文件已经在磁盘上，但开机时先绑定显卡的仍然是 `nouveau`。

## 让 NVIDIA 接管，再拔掉 HDMI 验证

我保留 HDMI 接线，在 GRUB 按 `e` 编辑 Kali 启动项。如果 `linux` 那一行有 `nomodeset`，就先移除，再在末尾加上这组参数：

```text
module_blacklist=nouveau modules_load=nvidia_drm nvidia_drm.modeset=1
```

按 `Ctrl+X` 继续启动，进桌面后，用这两条检查：

```bash
lspci -nnk -s 01:00.0
nvidia-smi
```

我先看 `lspci` 的 **Kernel driver in use**，再看 `nvidia-smi` 是否列出显卡和图形进程。即使 `Kernel modules` 一栏仍然出现 `nouveau`，实际绑定以 **Kernel driver in use** 为准。这一轮是一次性测试。如果两块屏都黑，重启即可撤销 GRUB 临时编辑。

这组参数阻止 `nouveau` 加载，同时请求启动时加载 `nvidia_drm` 并启用显示模式设置。这次测试里，`lspci` 显示 `Kernel driver in use: nvidia`，`nvidia-smi` 列出了 RTX 5060 和正在使用它的 Xorg。**内屏也终于亮了。**

### 把验证过的参数保存到以后每次开机

先在这一轮确认内屏能显示，再拔掉 HDMI 看内屏能否单独工作。两项验证通过后，在终端执行 `sudo nano /etc/default/grub`，找到 `GRUB_CMDLINE_LINUX_DEFAULT=`。如果原来的内容是 `"quiet splash nomodeset"`，改完就是：

```text
GRUB_CMDLINE_LINUX_DEFAULT="quiet splash module_blacklist=nouveau modules_load=nvidia_drm nvidia_drm.modeset=1"
```

这里只是以 `quiet splash` 为例，实际编辑时保留自己原有的其他参数。按 `Ctrl+O` 保存、回车确认，再按 `Ctrl+X` 退出。执行下面的命令，等它成功生成配置后再重启。

确认这一次能用之后，我把验证过的参数写进 `/etc/default/grub` 的 `GRUB_CMDLINE_LINUX_DEFAULT` 引号内，保留其他参数并去掉 `nomodeset`，然后执行：

```bash
sudo update-grub
```

如果以后要临时退回原来的驱动路径，可以在 GRUB 按 `e`，只在当次启动移除新增的三个参数。若需要尝试之前的应急路径，再临时加回 `nomodeset`。

拔掉 HDMI 再重启，Kali 登录界面直接出现在笔记本内屏上。折腾这么多轮，总算可以撒花了。

>顺便一提，由于我连接的是副屏，任务栏仍然在无法显示的主屏上（甚至终端窗口也在主屏上），就导致虽然能进桌面了，但是是一个残缺的桌面，好在文件管理器可以正常使用，通过盲输命令，再把结果用txt返回到某一目录的形式完成了诸多操作。现在想想也是挺厉害的，曲线救国说是。