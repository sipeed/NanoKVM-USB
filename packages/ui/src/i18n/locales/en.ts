const en = {
  translation: {
    camera: {
      tip: 'Waiting for authorization...',
      denied: 'Authorization failed',
      authorize:
        'Remote desktop requires camera permission. Please grant camera permission in the settings.',
      failed: 'Failed to connect camera. Please try again.'
    },
    modal: {
      title: 'Select USB Device',
      selectVideo: 'Please select a video input device',
      selectSerial: 'Select serial device',
      selectBaudRate: 'Please select baud rate',
      preview: 'Preview Only',
      previewHint:
        'View the video without a serial connection. Keyboard and mouse will be unavailable.',
      autoReconnect: 'Auto Reconnect',
      baudRate: 'Baud Rate',
      previewBanner: 'Preview mode: serial is not connected, keyboard and mouse are unavailable',
      connectSerial: 'Connect serial',
      showAllPorts: 'Show all serial ports',
      disconnectSerial: 'Disconnect Serial'
    },
    menu: {
      video: 'Video',
      audio: 'Audio',
      recorder: 'Recorder',
      screenshot: 'Screenshot',
      fullscreen: 'Fullscreen',
      settings: 'Settings',
      serial: 'Serial',
      keyboard: 'Keyboard',
      mouse: 'Mouse',
      serialPort: {
        device: 'Serial Device',
        baudRate: 'Baud Rate',
        noDeviceFound: 'No serial devices found',
        clickToSelect: 'Click to select serial port'
      }
    },
    video: {
      resolution: 'Resolution',
      scale: 'Scale',
      customResolution: 'Custom',
      capture: 'Uncompressed (exp.)',
      retry30: 'Could not start capture at 60 fps. Retrying at 30 fps.',
      captureFailed: 'Uncompressed capture failed',
      captureDevice: 'Capture Device',
      sharpness: 'Sharpness',
      device: 'Device',
      custom: {
        title: 'Custom Resolution',
        width: 'Width',
        height: 'Height',
        confirm: 'Ok',
        cancel: 'Cancel'
      },
      auto: 'Auto',
      rotation: 'Rotation'
    },
    audio: {
      tip: 'Tip',
      permission:
        'Microphone access is required to connect your USB audio device. The operating system classifies USB inputs as microphones, so this permission is necessary.\n\nThis action is solely for device connectivity and does not enable audio recording.',
      viewDoc: 'View document.',
      ok: 'Ok'
    },
    keyboard: {
      paste: 'Paste',
      virtualKeyboard: 'Keyboard',
      shortcut: {
        title: 'Shortcuts',
        custom: 'Custom',
        capture: 'Click here to capture shortcut',
        clear: 'Clear',
        save: 'Save',
        captureTips:
          'Capturing system-level keys (such as the Windows key) requires full-screen permission.',
        enterFullScreen: 'Toggle full-screen mode.'
      },
      pasteWithDialog: 'Paste with Preview',
      pasting: 'Pasting...',
      confirmPaste: 'Confirm Paste',
      pastePreview: 'Text to paste',
      characters: 'characters',
      stop: 'Stop',
      cancel: 'Cancel',
      pressStopToCancel: 'Press Stop to cancel',
      layoutMissing: 'Target keyboard layout cannot type {{count}} character(s); nothing was sent',
      pasteFailed: 'Paste failed',
      loginSendFailed: 'Send failed'
    },
    screenshot: {
      fullScreen: 'Full Screen',
      selectArea: 'Select Area',
      dragToSelect: 'Drag to select area. Press Escape to cancel.'
    },
    mouse: {
      cursor: {
        title: 'Cursor',
        pointer: 'Pointer',
        grab: 'Grab',
        cell: 'Cell',
        hide: 'Hide'
      },
      mode: 'Mouse mode',
      absolute: 'Absolute mode',
      relative: 'Relative mode',
      direction: 'Wheel direction',
      scrollUp: 'Scroll up',
      scrollDown: 'Scroll down',
      speed: 'Wheel speed',
      fast: 'Fast',
      slow: 'Slow',
      requestPointer: 'Using relative mode. Please click desktop to get mouse pointer.',
      jiggler: {
        title: 'Mouse Jiggler',
        enable: 'Enable',
        disable: 'Disable'
      }
    },
    settings: {
      title: 'Settings',
      appearance: {
        title: 'Appearance',
        language: 'Language',
        menu: 'Menu Bar',
        menuTips: 'Open menu bar when launch'
      },
      keyboard: {
        title: 'Keyboard'
      },
      menu: {
        title: 'Menu'
      },
      keyboardLayout: {
        title: 'Keyboard Layout',
        experimental:
          'Non-US layouts are experimental: some characters may be typed incorrectly on Windows targets.'
      },
      tooltips: {
        title: 'Show Tooltips'
      },
      pasteSpeed: {
        title: 'Paste Speed'
      },
      customizeMenu: {
        title: 'Customize Menu',
        mainMenu: 'Main menu',
        subMenus: 'Submenus',
        hidden: 'Hidden items',
        hide: 'Hide',
        show: 'Show',
        promote: 'Promote to main menu',
        demote: 'Move back into submenu',
        promoted: 'promoted',
        save: 'Save',
        reset: 'Reset'
      },
      update: {
        title: 'Check for Updates',
        latest: 'You already have the latest version.',
        outdated: 'An update is available. Are you sure you want to update now?',
        downloading: 'Downloading...',
        installing: 'Installing...',
        failed: 'Update failed. Please retry.',
        confirm: 'Confirm',
        cancel: 'Cancel'
      },
      about: {
        title: 'About',
        version: 'Version',
        community: 'Community'
      },
      reset: {
        title: 'Reset Settings',
        description: 'Reset all application settings to default values',
        warning: 'Warning',
        warningDescription: 'This action cannot be undone. All your custom settings will be lost.',
        button: 'Reset All Settings',
        confirmTitle: 'Confirm Reset',
        confirmMessage:
          'Are you sure you want to reset all settings? This action cannot be undone.',
        confirm: 'Reset',
        cancel: 'Cancel'
      },
      language: 'Language',
      document: 'Document',
      download: 'Download'
    },
    serial: {
      notSupported:
        'Serial not supported. Please use the desktop Chrome browser to enable mouse and keyboard.',
      notConnected: 'Serial not connected. Click to connect.',
      failed: 'Failed to connect serial. Please try again'
    }
  }
}

export default en
