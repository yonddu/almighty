#!/bin/sh
# 게임에 실제로 쓰는 글자만 남겨 폰트를 줄인다. fonts-src/ 에 Gowun Batang, Gowun Dodum(OFL) TTF 가 필요하다.
cd "$(dirname "$0")/.."
cat index.html src/*.js > /tmp/almighty-text.txt; echo '0123456789억만조년전후약은는이가을를과와로으.,%%:·' >> /tmp/almighty-text.txt
sub() { python3 -m fontTools.subset "fonts-src/$1.ttf" --text-file=/tmp/almighty-text.txt --unicodes=U+20-7E --flavor=woff2 --layout-features='kern,liga' --output-file="src/assets/$2.woff2"; }
sub GowunBatang-Regular batang; sub GowunBatang-Bold batang-b; sub GowunDodum-Regular dodum
