// Convert the offset-table DDS and companion FIC into RGBA for WebP encoding.
#include "fic.hpp"
#include <filesystem>
#include <fstream>
#include <iostream>
#include <cstring>
using namespace std;
vector<byte> read(const string& path) {
    ifstream f(path,ios::binary|ios::ate);
    if(!f)throw runtime_error(path);
    vector<byte> bytes(f.tellg()); f.seekg(0);f.read(reinterpret_cast<char*>(bytes.data()),bytes.size());return bytes;
}
int main(int argc,char** argv) {
    if(argc!=2)return 1;
    string name=argv[1];auto dds=read(name+".dds");
    auto word=[&](size_t i){uint32_t v;memcpy(&v,dds.data()+i,4);return v;};
    size_t p=128,w=word(16),h=word(12);
    vector<span<const uint32_t>> levels;
    for(unsigned i=0;i<word(28);i++) {
        if(p+w*h*4>dds.size())throw runtime_error("Invalid FIC index");
        levels.emplace_back(reinterpret_cast<const uint32_t*>(dds.data()+p),w*h);
        p+=w*h*4;w=max<size_t>(1,w/2);h=max<size_t>(1,h/2);
    }
    auto image=civ5::rendering::leaders::DecodeFic(read(name+".fic"),levels,2048,12);
    if(!image)throw runtime_error(name);
    cout<<image->width<<" "<<image->height<<"\n";
    ofstream out(name+".bgra",ios::binary);auto& pixels=image->levels[0];
    out.write(reinterpret_cast<const char*>(pixels.data()),pixels.size()*4);
}
