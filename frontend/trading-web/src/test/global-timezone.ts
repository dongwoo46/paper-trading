/** 시험 시간대를 서비스 시간대(Asia/Seoul)로 고정, 실행 기계(CI 는 UTC)와 무관하게 «현지 날짜» 기댓값이 같아지게 함. 시험 프로세스가 만들어지기 전에 환경 값으로 넘겨야 해서 전역 준비에서 설정 */
export default function setup() {
  process.env.TZ = "Asia/Seoul"
}
