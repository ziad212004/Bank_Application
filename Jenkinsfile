pipeline {
  agent any
  options { timestamps() }
  environment {
    IMAGE = "ziadayman04/bank-app:v${BUILD_NUMBER}"
    PORT  = '3000'
  }
  stages {
    stage('1 Code Commit') {
      steps { checkout scm }
    }
    stage('2 SAST') {
      steps {
        sh 'docker run --rm -v $PWD:/src semgrep/semgrep semgrep scan --config auto /src --json -o /src/sast.json || true'
      }
    }
    stage('3 Build') {
      steps {
        sh 'docker run --rm -v $PWD:/app -w /app node:20 npm ci --ignore-scripts || true'
      }
    }
    stage('4 SCA') {
      steps {
        sh 'docker run --rm -v $PWD:/src aquasec/trivy fs --timeout 30m --scanners vuln --format json -o /src/sca.json /src || true'
      }
    }
    stage('5 Container Image') {
      steps { sh 'docker build -t $IMAGE .' }
    }
    stage('6 Container Scan') {
      steps {
       sh 'docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v $PWD:/out aquasec/trivy image --timeout 30m --format json -o /out/image.json $IMAGE || true'
      }
    }
    stage('7 Push to Registry') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'U', passwordVariable: 'P')]) {
          sh 'echo $P | docker login -u $U --password-stdin'
          sh 'docker push $IMAGE'
        }
      }
    }
    stage('8 Deploy to Test') {
      steps {
        sh 'docker rm -f test-app || true'
        sh 'docker rmi $IMAGE || true'
        sh 'docker pull $IMAGE'
        sh 'docker run -d --name test-app -p $PORT:3000 $IMAGE'
        sh 'sleep 30'
      }
    }
    stage('9 DAST') {
      steps {
        sh 'docker run --rm -u root --network host -v $PWD:/zap/wrk ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t http://localhost:$PORT -J dast.json || true'
      }
    }
  }
  post {
    always {
      sh 'docker rm -f test-app || true'
      archiveArtifacts artifacts: '*.json', allowEmptyArchive: true
    }
  }
}
