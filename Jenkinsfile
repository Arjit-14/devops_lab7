pipeline {
    agent any

    environment {
        IMAGE_NAME     = 'freshbasket-jenkins'
        CONTAINER_NAME = 'freshbasket-jenkins-live'
        HOST_PORT      = '3002'
    }

    stages {
        stage('1. Checkout') {
            steps {
                checkout scm
                sh 'git log -1 --oneline'
            }
        }

        stage('2. Install & Build') {
            steps {
                sh 'node -v && npm -v'
                sh 'npm ci'
                sh 'npm run build'
            }
        }

        stage('3. Automated Tests (Safety Gate)') {
            steps {
                sh 'npm test'
            }
        }

        stage('4. Build Docker Image') {
            steps {
                sh """
                    docker build -t ${IMAGE_NAME}:${BUILD_NUMBER} -t ${IMAGE_NAME}:latest .
                """
            }
        }

        stage('5. Deploy Container & Verify') {
            steps {
                sh """
                    docker rm -f ${CONTAINER_NAME} || true
                    docker run -d --name ${CONTAINER_NAME} -p ${HOST_PORT}:3000 ${IMAGE_NAME}:${BUILD_NUMBER}
                    sleep 3
                    docker exec ${CONTAINER_NAME} wget -qO- http://localhost:3000/health
                """
            }
        }
    }

    post {
        success {
            echo "Deployment succeeded! Open http://localhost:${HOST_PORT} to view FreshBasket."
        }
        failure {
            echo "Pipeline failed! Existing deployment was NOT overwritten if tests failed."
        }
    }
}
