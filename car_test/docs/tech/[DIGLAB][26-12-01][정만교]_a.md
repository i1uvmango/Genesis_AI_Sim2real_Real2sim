STORM : 2초 동안(interval)구간에서 `등속직선운동` 을 가정한 후 gaussian rendering 하여 depth 설정
* 여기서 속도는 실제 frame 속에서 차량이나 물체의 속도 : depth 추정용

flowmatching : 
* 여기서 속도는 denoising의 속도 : 이게 왜 중요하냐? --> 

meanflow(new) : flowmatching 은 계산을 여러번 하는데, meanflow는 1 step denoising처럼 1번 계산하여 flowmatching 만큼의 품질을 뽑아냄 --> 시간/계산 최적화