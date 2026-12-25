const zh = {
  translation: {
    camera: {
      tip: '等待授权...',
      denied: '权限不足',
      authorize: '远程桌面需要获取摄像头权限，请在设置中授予访问权限。',
      failed: '摄像头连接失败，请重试。'
    },
    modal: {
      title: '选择 USB 设备',
      selectVideo: '请选择视频输入设备',
      selectSerial: '选择串口设备',
      selectBaudRate: '请选择波特率',
      preview: '仅预览画面',
      previewHint: '不连接串口，仅查看视频画面。预览时无法使用键盘和鼠标。',
      autoReconnect: '自动重连',
      baudRate: '波特率',
      previewBanner: '预览模式：串口未连接，键盘和鼠标不可用',
      connectSerial: '连接串口',
      showAllPorts: '显示全部串口',
      disconnectSerial: '断开串口'
    },
    menu: {
      video: '视频',
      audio: '音频',
      recorder: '录制',
      screenshot: '截图',
      fullscreen: '全屏',
      settings: '设置',
      serial: '串口',
      keyboard: '键盘',
      mouse: '鼠标',
      serialPort: {
        device: '串口设备',
        baudRate: '波特率',
        noDeviceFound: '未找到串口设备',
        clickToSelect: '点击选择串口'
      }
    },
    video: {
      resolution: '分辨率',
      scale: '缩放',
      customResolution: '自定义',
      capture: '无压缩（实验性）',
      retry30: '无法以 60 fps 启动采集，正在以 30 fps 重试。',
      captureFailed: '无压缩采集失败',
      captureDevice: '采集设备',
      sharpness: '锐度',
      device: '设备',
      custom: {
        title: '自定义分辨率',
        width: '宽度',
        height: '高度',
        confirm: '确定',
        cancel: '取消'
      },
      auto: '自动',
      rotation: '旋转'
    },
    audio: {
      tip: '提示',
      permission:
        '需要麦克风权限来获取 USB 设备的音频信号。因为电脑系统会将 USB 音频输入设备识别为麦克风，而非扬声器。\n\n此操作仅用于设备连接，不会录制任何声音。',
      viewDoc: '查看文档。',
      ok: '确定'
    },
    kkeyboard: {
      paste: '粘贴',
      virtualKeyboard: '虚拟键盘',
      shortcut: {
        title: '快捷键',
        custom: '自定义',
        capture: '点击此处捕获快捷键',
        clear: '清空',
        save: '保存'
      }
    },
    screenshot: {
      fullScreen: '全屏截图',
      selectArea: '选择区域',
      dragToSelect: '拖拽选择区域，按 Esc 取消。'
    },
    mouse: {
      cursor: {
        title: '鼠标指针',
        pointer: '箭头',
        grab: '抓取',
        cell: '单元',
        hide: '隐藏'
      },
      mode: '鼠标模式',
      absolute: '绝对模式',
      relative: '相对模式',
      direction: '滚轮方向',
      scrollUp: '向上',
      scrollDown: '向下',
      speed: '滚轮速度',
      fast: '快',
      slow: '慢',
      requestPointer: '正在使用鼠标相对模式，请点击桌面获取鼠标指针。',
      jiggler: {
        title: '空闲晃动',
        enable: '启用',
        disable: '禁用'
      }
    },
    settings: {
      title: '设置',
      appearance: {
        title: '外观',
        language: '语言',
        menu: '菜单栏',
        menuTips: '启动时是否打开菜单栏'
      },
      keyboard: {
        title: '键盘'
      },
      menu: {
        title: '菜单'
      },
      keyboardLayout: {
        title: '目标键盘布局',
        experimental: '非 US 布局为实验性功能：Windows 被控机上部分字符可能输入错误。'
      },
      tooltips: {
        title: '显示提示'
      },
      pasteSpeed: {
        title: '粘贴速度'
      },
      customizeMenu: {
        title: '自定义菜单',
        mainMenu: '主菜单',
        subMenus: '子菜单',
        hidden: '已隐藏项',
        hide: '隐藏',
        show: '显示',
        promote: '提升到主菜单',
        demote: '移回子菜单',
        promoted: '已提升',
        save: '保存',
        reset: '恢复默认'
      },
      update: {
        title: '更新',
        latest: '已经是最新版本。',
        outdated: '有新的可用版本，确定要更新吗？',
        downloading: '下载中...',
        installing: '安装中...',
        failed: '更新失败，请重试。',
        confirm: '确认'
      },
      about: {
        title: '关于',
        version: '版本',
        community: '社区'
      },
      reset: {
        title: '重置设置',
        description: '将所有应用程序设置重置为默认值',
        warning: '警告',
        warningDescription: '此操作无法撤销。所有自定义设置将丢失。',
        button: '重置所有设置',
        confirmTitle: '确认重置',
        confirmMessage: '您确定要重置所有设置吗？此操作无法撤销。',
        confirm: '重置',
        cancel: '取消'
      },
      language: '语言',
      document: '文档',
      download: '下载'
    },
    serial: {
      notSupported: '当前浏览器不支持串口，无法使用键鼠。请使用桌面版 Chrome 浏览器。',
      notConnected: '串口未连接，点击连接。',
      failed: '串口连接失败，请重试。'
    },
    keyboard: {
      paste: '粘贴',
      virtualKeyboard: '虚拟键盘',
      shortcut: {
        title: '快捷键',
        custom: '自定义',
        capture: '点击此处捕获快捷键',
        clear: '清空',
        save: '保存',
        captureTips: '捕获系统级按键（如 Windows 键）需要全屏权限。',
        enterFullScreen: '切换全屏模式。'
      },
      pasteWithDialog: '预览后粘贴',
      pasting: '正在粘贴...',
      confirmPaste: '确认粘贴',
      pastePreview: '待粘贴文本',
      characters: '个字符',
      stop: '停止',
      cancel: '取消',
      pressStopToCancel: '按“停止”取消',
      layoutMissing: '目标键盘布局无法输入 {{count}} 个字符，已取消发送',
      pasteFailed: '粘贴失败',
      loginSendFailed: '发送失败'
    }
  }
}

export default zh
