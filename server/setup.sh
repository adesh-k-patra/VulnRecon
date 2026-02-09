#!/bin/bash

set -e

# Install Go
#curl -OL https://go.dev/dl/go1.23.2.linux-amd64.tar.gz
curl -OL https://go.dev/dl/go1.23.4.linux-amd64.tar.gz
tar -C /usr/local -xvf go1.23.4.linux-amd64.tar.gz
export PATH=$PATH:/usr/local/go/bin

#tools
# go install -v github.com/owasp-amass/amass/v4/...@master
go install -v github.com/projectdiscovery/subfinder/v2/cmd/subfinder@latest
go install -v github.com/projectdiscovery/naabu/v2/cmd/naabu@latest
go install -v github.com/projectdiscovery/httpx/cmd/httpx@latest
go install -v github.com/projectdiscovery/nuclei/v3/cmd/nuclei@latest
go install github.com/tomnomnom/waybackurls@latest

# Move binaries
mv /root/go/bin/* /usr/local/bin/

# Install additional tools
apt-get update && apt-get install -y unzip postgresql-client

# Install gowitness
wget https://github.com/sensepost/gowitness/releases/download/3.0.5/gowitness-3.0.5-linux-amd64
chmod +x gowitness-3.0.5-linux-amd64
mv gowitness-3.0.5-linux-amd64 /usr/local/bin/gowitness

# Install findomain
wget https://github.com/Findomain/Findomain/releases/download/9.0.4/findomain-linux.zip
unzip findomain-linux.zip 
mv findomain /usr/local/bin/findomain
chmod +x /usr/local/bin/findomain
