const zh_tw = {
  translation: {
    serial: {
      notSupported: '當前瀏覽器不支援序列埠，無法使用鍵鼠。請使用桌面版 Chrome 瀏覽器。',
      notConnected: '序列埠未連線，點擊連線。',
      failed: '序列埠連線失敗，請重試。'
    },
    camera: {
      tip: '等待授權中...',
      denied: '權限不足',
      authorize: '遠端桌面需要取得攝影機權限，請在瀏覽器設定中允許使用攝影機。',
      failed: '攝影機連線失敗，請重試。'
    },
    modal: {
      title: '選擇 USB 裝置',
      selectVideo: '請選擇視訊輸入裝置',
      selectSerial: '選擇串口設備',
      preview: '僅預覽畫面',
      previewHint: '不連接串口，僅檢視視訊畫面。預覽時無法使用鍵盤和滑鼠。',
      autoReconnect: '自動重連',
      baudRate: '波特率',
      previewBanner: '預覽模式：序列埠未連線，鍵盤與滑鼠不可用',
      connectSerial: '連線序列埠',
      showAllPorts: '顯示全部序列埠',
      disconnectSerial: '中斷序列埠'
    },
    menu: {
      serial: '序列埠',
      keyboard: '鍵盤',
      mouse: '滑鼠'
    },
    video: {
      resolution: '解析度',
      customResolution: '自訂',
      capture: '無壓縮（實驗性）',
      retry30: '無法以 60 fps 啟動擷取，正在以 30 fps 重試。',
      captureFailed: '無壓縮擷取失敗',
      captureDevice: '擷取裝置',
      sharpness: '銳利度',
      device: '裝置',
      custom: {
        title: '自訂解析度',
        width: '寬度',
        height: '高度',
        confirm: '確定',
        cancel: '取消'
      }
    },
    keyboard: {
      paste: '貼上',
      virtualKeyboard: '虛擬鍵盤',
      shortcut: {
        ctrlAltDel: 'Ctrl + Alt + Delete',
        ctrlD: 'Ctrl + D',
        winTab: 'Win + Tab'
      },
      layoutMissing: '目標鍵盤佈局無法輸入 {{count}} 個字元，已取消傳送',
      pasteFailed: '貼上失敗',
      loginSendFailed: '傳送失敗'
    },
    mouse: {
      cursor: {
        title: '滑鼠指標',
        pointer: '箭頭',
        grab: '抓取',
        cell: '格線',
        hide: '隱藏'
      },
      mode: '滑鼠模式',
      absolute: '絕對模式',
      relative: '相對模式',
      direction: '滾輪方向',
      scrollUp: '向上',
      scrollDown: '向下',
      speed: '滾輪速度',
      fast: '快',
      slow: '慢',
      requestPointer: '正在使用滑鼠相對模式，請點擊桌面取得滑鼠指標。'
    },
    settings: {
      language: '語言',
      document: '文件',
      download: '下載'
    }
  }
}

export default zh_tw
