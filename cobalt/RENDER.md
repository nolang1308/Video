# cobalt를 Render에 무료로 배포하기

집 Mac을 켜둘 필요 없이, 어디서나 동작하는 cobalt 백엔드를 Render 무료 플랜에 올린다.
(무료 플랜은 15분 미사용 시 잠들고, 다음 첫 요청 때 30초~1분 깨어나는 지연이 있다.)

---

## 1. 가입

1. https://render.com 접속 → **Get Started** → GitHub/Google/이메일로 가입.

## 2. 웹 서비스 생성 (기존 Docker 이미지 사용)

1. 대시보드 → **New +** → **Web Service**
2. **"Deploy an existing image"** 선택 (GitHub 연결 불필요)
3. **Image URL** 입력:
   ```
   ghcr.io/imputnet/cobalt:11
   ```
4. **Next / Connect**

## 3. 기본 설정

- **Name**: 원하는 이름 (이게 주소가 된다). 예: `my-cobalt` → 주소는 `https://my-cobalt.onrender.com`
  - 정한 이름을 기억해 둘 것. (앱에 이 주소를 넣어야 함)
- **Region**: `Singapore` (한국에서 가장 가까움)
- **Instance Type**: **Free** 선택

## 4. 환경 변수 (Environment Variables)

아래 5개를 그대로 추가한다. `<이름>` 부분만 3번에서 정한 이름으로 바꾼다.

| Key | Value |
|-----|-------|
| `API_URL` | `https://<이름>.onrender.com/`  ← **끝에 슬래시 `/` 필수** |
| `API_PORT` | `10000` |
| `API_AUTH_REQUIRED` | `1` |
| `API_KEY_URL` | `file:///etc/secrets/keys.json` |
| `COOKIE_PATH` | `/etc/secrets/cookies.json` |

## 5. 비밀 파일 (Secret Files)

같은 화면의 **Advanced → Secret Files**에서 파일 2개를 추가한다.
Render는 이 파일들을 `/etc/secrets/<파일명>` 경로에 올려준다.

**파일 1**
- Filename: `keys.json`
- Contents: 로컬 `cobalt/keys.json` 파일 내용을 그대로 복사해 붙여넣기

**파일 2**
- Filename: `cookies.json`
- Contents: 로컬 `cobalt/cookies.json` 파일 내용을 그대로 복사해 붙여넣기

> 두 파일 모두 민감 정보(API 키 / 트위터 로그인 쿠키)다. 외부에 노출하지 말 것.

## 6. 배포

1. **Create Web Service** 클릭 → 몇 분 기다리면 빌드/배포 완료.
2. 상단에 표시되는 주소(`https://<이름>.onrender.com`)를 확인.
3. **Logs** 탭에서 `API URL: ...`, `cobalt API ... started` 비슷한 로그가 보이면 정상.

## 7. 동작 확인 (선택)

터미널에서 (키는 본인 keys.json의 UUID로):

```bash
curl -X POST https://<이름>.onrender.com/ \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -H "Authorization: Api-Key b884351c-0127-45d8-a6e7-f5c50740d654" \
  -d '{"url":"https://x.com/i/status/1"}'
```

`{"status":"error",...}` 같은 JSON이 오면(연결은 성공) OK.
`401`/인증 오류가 오면 키/환경변수를 다시 확인.

## 8. 앱에 주소 반영

배포된 주소(`https://<이름>.onrender.com`)를 알려주면
`src/services/config.ts`의 `DEFAULT_INSTANCE`를 그 주소로 교체하고 빌드한다.
(API 키는 이미 앱에 고정해 두었다.)
