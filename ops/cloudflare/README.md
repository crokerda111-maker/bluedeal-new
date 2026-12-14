# 블루딜 Workers 이전 점검

## 별도 미리보기

이 브랜치의 기본 대상은 `bluedeal-preview`다. 운영 도메인, 예약 작업 및 운영 DB를 연결하지 않는다. 테스트용 Worker에는 비밀값을 등록하지 않는다. 검색 수집과 수정 요청을 차단하고 운영용 환경변수가 감지되면 요청을 거부한다.

GitHub Actions는 `codex/cloudflare-20261214` 브랜치에 올린 커밋만 검사한다. 로컬 Worker 검증에 성공하면 같은 빌드로 테스트 Worker를 배포하고, 원격에서 커밋과 주요 페이지를 다시 확인한다. GitHub의 `bluedeal-preview` 환경은 이 브랜치에만 열어 둔다. 환경의 비밀 설정 `CLOUDFLARE_ACCOUNT_ID`와 `BLUEDEAL_PREVIEW_DEPLOY_TOKEN`은 배포 단계에서만 사용한다. 토큰은 이 Worker 하나에만 편집 권한을 주고 만료 기간을 짧게 지정한다. 만료되면 자동 배포가 중단된다. `BLUEDEAL_PREVIEW_ORIGIN` 환경 변수는 이 Worker의 HTTPS 주소다. 운영 브랜치와 Vercel 설정은 이 작업에서 변경하지 않는다.

Node.js 24를 사용한다. Linux에서 아래 순서로 점검한다.

```sh
npm ci
npm run cf:test
node --test ops/tests/daily-pc-local.mjs
npm run cf:tools
npm run cf:build
npm run cf:check
```

`cf:tools`는 기존 Next.js 설치 및 잠금 파일을 그대로 둔 채 빌드 환경에 지정한 버전의 OpenNext와 Wrangler를 설치한다. `cf:check`는 배포하지 않는다. 출력의 원본 크기와 정적 파일 개수를 확인한다. 무료 한도 안에 있어도 실제 CPU 사용량 및 오류율 확인이 필요하다.

위 점검에서 읽기 전용 캐시를 채운 다음 로컬에서 `npx wrangler dev --local --ip 127.0.0.1 --port 8787`을 열고 다른 터미널에서 `npm run cf:smoke`를 실행한다. 원격 미리보기에는 `npm run cf:smoke -- https://bluedeal-preview.<계정>.workers.dev`로 같은 커밋을 비교한다. 기존 운영 주소는 이 테스트에서 받지 않는다. 로그인 화면은 확인하지만 실제 Google 인증은 기존 운영 도메인에서만 가능하다.

## 공개 이미지

Workers 빌드는 원본과 해시가 일치하는 사진만 같은 사이트의 정적 파일로 제공한다. 원본은 그대로 두고, 사진이 바뀌거나 캐시 주소를 불러오지 못하면 기존 경로를 사용한다. 사이트를 배포할 때마다 미리보기의 사진 MIME 유형, SHA-256, 장기 캐시 설정을 확인한다. 일반 Vercel 빌드에서는 주소를 변경하지 않는다.

목록을 갱신할 때는 저장소 루트에서 `python ops/cloudflare/pack-images.py`를 실행한다. 포함할 사진을 검토하고 `.test-tmp/images.json`을 `ops/cloudflare/images.json`으로 복사한다. 별도 Pages 프로젝트용 ZIP도 만들어지며, 브라우저 업로드를 완료한 경우 `node ops/cloudflare/verify-images.mjs`로 해당 주소를 따로 확인할 수 있다. 미리보기 주소는 운영 사이트에 연결하지 않는다.

## 운영 전환 전

1. 미리보기에서 홈·가격·검색·이미지·공유 카드와 대표 상품 페이지를 확인한다. 기존 가격 수집기의 검증 기준인 `/api/version`의 커밋, `/api/prices/status`의 커밋과 가격 데이터 지문을 동일 버전끼리 대조한다. 빌드 후에는 변경된 상품 데이터와 코드가 없는지 다시 확인한다.
2. 운영용 `bluedeal`에만 기존 Redis REST 연결과 회원·인증·제휴 설정을 런타임 보안 변수로 연결한다. 설정 이름은 `policy.mjs`와 기존 서버 코드를 참조한다. 기존 회원 식별 키와 데이터베이스를 유지한다. 값은 빌드 로그나 Git에 넣지 않는다. Google 회원 가입·로그인과 글쓰기 설정을 각각 기존 운영값에 맞춘다. 운영 빌드는 `node ops/cloudflare/build.mjs production`을 사용한다. 운영 대상은 기본적으로 workers.dev, 버전 미리보기 및 자동 도메인 연결이 꺼져 있다.
3. PC에서 `node ops/collector/daily-pc.mjs --check`로 수집기 로드를 확인한다. 실제 실행은 기존 저장소 설정을 안전하게 주입한 환경에서 `--run`을 사용한다. 기존 Vercel 오전 10시(KST) 작업과 중복 등록하지 않는다. 이 작업은 PC가 켜져 있어야 한다. 다른 가격 갱신 작업과 구분한다.
4. 기존 DNS 전체와 DNSSEC 상태를 확인한다. 웹 외의 메일·인증·기타 서브도메인 레코드도 대조한다. 활성 네임서버와 인증서를 확인한 뒤 운영 호스트와 www를 전환한다. 정적 파일 요청까지 포함한 www 리디렉션을 확인한다.
5. 전환 직후 기존 계정 로그인, 공개 글·비공개 문의, 가격·상품 사진, 검색 수집과 사이트맵, 제휴 이동 및 캐시 방지를 확인한다. 제휴처로 자동 이동하거나 클릭 통계를 만들지 않는 검증부터 수행한다. Worker의 CPU 초과, 5xx 및 이미지 오류를 확인한다. 기존 Vercel 방문 분석 스크립트는 Worker에서 실행하지 않는다.
6. 다음 가격 반영과 일일 수집까지 검증한 후 기존 배포와 예약 작업을 정리한다. 오류 시 사전에 보관한 웹 DNS 레코드와 기존 Vercel 배포를 복구하고 수집 주체가 하나인지 재확인한다. 회원 및 게시글 데이터를 덮어쓰지 않는다.
