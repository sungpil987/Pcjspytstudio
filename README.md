# Jogic Studio PC
Windows 10/11 x64용 가사해석 영상 편집기. [최신 ZIP](https://github.com/sungpil987/Pcjspytstudio/releases/latest/download/Jogic-PC-Windows-x64.zip)을 **전부 압축 해제**하고 Jogic 폴더에서 Jogic.exe를 실행합니다. 서명되지 않은 개인용 빌드입니다.

1. 음원 파일을 선택합니다. 곡명과 가수명으로 LRCLIB 가사와 iTunes 앨범 이미지를 조회합니다. 수동 전체 검색은 NetEase도 사용합니다. 네트워크나 검색 결과가 없어도 직접 파일을 열 수 있습니다.
2. 배경 탭에서 이미지, GIF 또는 영상을 고릅니다. 배경 영상은 소리를 제거하고 30fps로 변환해 반복합니다.
3. 가사 탭에서 SRT/LRC 가져오기, 영어와 한글 붙여넣기, 줄 편집, 수동 타이밍 또는 자동 싱크를 사용합니다. 음성 인식은 처음에 모델을 내려받은 뒤 PC에서 실행됩니다. 랩과 노래는 반드시 싱크를 확인하세요.
4. 스타일 탭에서 TTF/OTF, 언어, 위치, 색상, 크기, 배경, 720p/1080p 및 FPS를 설정합니다. 저장 탭에서 SRT 또는 H.264/AAC MP4를 내보냅니다. 최종 영상 확인 기능은 인코딩한 파일을 그대로 저장합니다.

입력란 밖에서 Space로 재생, 좌우 화살표로 1초, Shift와 좌우 화살표로 프레임 이동이 가능합니다. 현재 작업 하나가 %APPDATA% 아래 앱 폴더에 저장됩니다. 음원을 바꾸기 전에 SRT와 영상을 저장하세요. 원본 파일은 수정하지 않습니다. 임시 영상과 WAV 변환에 디스크 공간이 필요합니다. 사용 권한이 있는 자료만 사용하세요.

OpenSubtitles 검색 및 OpenAI 번역은 별도 키로 선택 실행합니다. 각각 검색어, 번역할 원문을 해당 서비스로 전송하며 비용이 발생할 수 있습니다. 키는 프로젝트에 저장하지 않습니다. 앱은 음원 파일을 업로드하지 않습니다.

### 개발
JSPYTstudio 4.9.20의 자막 편집기와 테스트 기반. Node 24에서 npm test 실행. Windows에서 npm install 후 .github/workflows/windows.yml에 명시한 ffmpeg.exe, whisper-cli.exe 및 DLL을 vendor에 넣고 npm start로 실행합니다. main 푸시 시 Windows에서 테스트 및 ZIP 배포가 진행됩니다.

### 구성 요소
- [Electron 41](https://github.com/electron/electron/tree/v41.0.0) MIT 및 Chromium 고지문은 배포 폴더에 포함됩니다.
- [whisper.cpp 1.7.6](https://github.com/ggml-org/whisper.cpp/tree/v1.7.6) MIT 고지문은 resources/app/assets에 포함됩니다. [Whisper 모델](https://huggingface.co/ggerganov/whisper.cpp)은 선택 다운로드입니다.
- [imageio-ffmpeg 0.6.0](https://github.com/imageio/imageio-ffmpeg/tree/v0.6.0)의 Windows FFmpeg 실행 파일을 독립 프로세스로 사용합니다. [FFmpeg 소스](https://ffmpeg.org/releases/) 및 [빌드 정보](https://github.com/BtbN/FFmpeg-Builds), GPLv3. 정확한 빌드 설정은 resources/app/vendor/ffmpeg.exe -version으로 확인합니다.
