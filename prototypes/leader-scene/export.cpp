// Export the selected Granny assets as packed mesh streams and sampled local poses.
#include <content/models/granny/granny.h>
#include <rendering/models/library/Material.hpp>
#include "fic.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>

namespace fs = std::filesystem;
using namespace std;
using civ5::rendering::models::library::MaterialInfo;
unordered_map<unsigned,string> palette;
char* lookup(void*, unsigned id) { return palette[id].data(); }
granny_file* readFile(const fs::path& name) {
    ifstream input(name,ios::binary); vector<char> data((istreambuf_iterator<char>(input)),{});
    return GrannyReadEntireFileFromMemory(data.size(),data.data());
}
granny_file_info* load(const string& name) {
    auto f=readFile(name.c_str());
    if(!f) throw runtime_error(name);
    granny_variant root{};
    GrannyGetDataTreeFromFile(f,&root);
    if(f->Header->StringDatabaseCRC==2)
        GrannyRebasePointersStringCallback(root.Type,root.Object,0,lookup,nullptr);
    return GrannyGetFileInfo(f);
}
ofstream meta;
template<class T> void stream(const string& path,const T* data,size_t count) {
    ofstream(path,ios::binary).write(reinterpret_cast<const char*>(data),count*sizeof(T));
}
void exportModel(string role,string asset,string clip) {
    auto info=load(asset+".gr2");
    auto anim=clip.empty()?nullptr:load(clip+".gr2")->Animations[0];
    for(int m=0;m<info->ModelCount;m++) {
        auto model=info->Models[m]; auto sk=model->Skeleton; auto n=sk->BoneCount;
        string key=asset+to_string(m);
        meta<<"model "<<key<<" "<<n<<" "<<model->MeshBindingCount<<" "<<role<<"\n";
        auto inst=GrannyInstantiateModel(model);auto local=GrannyNewLocalPose(n);auto world=GrannyNewWorldPose(n);
        if(anim) GrannyPlayControlledAnimation(0,anim,inst);
        int frames=anim?max(2,(int)ceil(anim->Duration*24)):1;
        vector<float> poses,bind;
        for(int i=0;i<n;i++) {
            auto& b=sk->Bones[i];meta<<"bone "<<b.ParentIndex<<" "<<quoted(b.Name)<<"\n";
            auto ib=reinterpret_cast<const float*>(&b.InverseWorld4x4);
            bind.insert(bind.end(),ib,ib+16);
        }
        for(int f=0;f<frames;f++) {
            GrannySetModelClock(inst,anim?anim->Duration*f/frames:0);
            GrannySampleModelAnimations(inst,0,n,local);
            GrannyBuildWorldPose(sk,0,n,local,nullptr,world);
            for(int i=0;i<n;i++) {
                auto& b=sk->Bones[i];
                auto t=GrannyGetLocalPoseTransform(local,i);
                poses.insert(poses.end(),t->Position,t->Position+3);
                poses.insert(poses.end(),t->Orientation,t->Orientation+4);
                for(int j=0;j<3;j++)poses.push_back(t->ScaleShear[j][j]);
                granny_variant light{};
                if(f==0 && b.ExtendedData.Type && GrannyFindMatchingMember(b.ExtendedData.Type,b.ExtendedData.Object,"LightInfo",&light)){
                    struct { int type; float color[3],intensity,falloff,hotspot,aspect; int useNear,useFar; float nearStart,nearEnd,farStart,farEnd; } values{};
                    granny_data_type_definition fields[]={{GrannyInt32Member,"Type"},{GrannyReal32Member,"Color",nullptr,3},
                        {GrannyReal32Member,"Intensity"},{GrannyReal32Member,"Falloff"},
                        {GrannyReal32Member,"Hotspot"},{GrannyReal32Member,"Aspect"},
                        {GrannyInt32Member,"Use Near Attenuation"},{GrannyInt32Member,"Use Far Attenuation"},
                        {GrannyReal32Member,"Near Attenuation Start"},{GrannyReal32Member,"Near Attenuation End"},
                        {GrannyReal32Member,"Far Attenuation Start"},{GrannyReal32Member,"Far Attenuation End"},
                        {GrannyEndMember}};
                    void* obj=nullptr; memcpy(&obj,light.Object,sizeof obj);
                    if(obj) {
                        GrannyConvertSingleObject(light.Type->ReferenceType,obj,fields,&values);
                        meta<<"light "<<values.type<<" "<<values.intensity<<" "<<values.falloff
                            <<" "<<values.hotspot<<" "<<values.aspect;
                        for(auto c:values.color)meta<<" "<<c;
                        meta<<" "<<(values.useNear?values.nearStart:0)<<" "<<(values.useNear?values.nearEnd:0)
                            <<" "<<(values.useFar?values.farStart:0)<<" "<<(values.useFar?values.farEnd:0);
                        auto matrix=GrannyGetWorldPose4x4(world,i);
                        for(int j=0;j<16;j++)meta<<" "<<matrix[j];
                        meta<<"\n";
                    }
                }
                granny_variant camera{};
                if(f==0 && b.ExtendedData.Type && GrannyFindMatchingMember(b.ExtendedData.Type,b.ExtendedData.Object,"CameraInfo",&camera)) {
                    float fov=1.0472f;
                    granny_data_type_definition fields[]={{GrannyReal32Member,"FOV"},{GrannyEndMember}};
                    void* obj=nullptr;memcpy(&obj,camera.Object,sizeof obj);
                    if(obj) GrannyConvertSingleObject(camera.Type->ReferenceType,obj,fields,&fov);
                    auto matrix=GrannyGetWorldPose4x4(world,i);
                    meta<<"camera "<<fov;
                    for(int j=0;j<16;j++)meta<<" "<<matrix[j];
                    meta<<"\n";
                }
            }
        }
        if(role=="lights" || role=="camera") continue;
        meta<<"poses "<<frames<<" "<<(anim?anim->Duration:0)<<"\n";
        stream(key+".poses",poses.data(),poses.size());stream(key+".bind",bind.data(),bind.size());
        for(int j=0;j<model->MeshBindingCount;j++) {
            auto mesh=model->MeshBindings[j].Mesh;string part=key+"_"+to_string(j);
            int nv=GrannyGetMeshVertexCount(mesh),ni=GrannyGetMeshIndexCount(mesh);
            vector<unsigned char> vertices(nv*40);vector<unsigned> indices(ni);
            GrannyCopyMeshVertices(mesh,GrannyPWNT3432VertexType,vertices.data());
            {
                granny_data_type_definition basisType[]={{GrannyReal32Member,"Tangent",nullptr,3},
                    {GrannyReal32Member,"Binormal",nullptr,3},{GrannyEndMember}};
                vector<float> basis(nv*6);
                GrannyCopyMeshVertices(mesh,basisType,basis.data());
                stream(part+".basis",basis.data(),basis.size());
            }
            bool hasEffects = false;
            for(int k=0;k<mesh->MaterialBindingCount;k++) {
                MaterialInfo mat;
                if(mat.Read(*mesh->MaterialBindings[k].Material) && mat.shaderSet().starts_with("Leader_VFX_"))
                    hasEffects = true;
            }
            if(hasEffects) {
                granny_data_type_definition coordinates[] = {{GrannyReal32Member,"TextureCoordinates1",nullptr,2},
                    {GrannyReal32Member,"TextureCoordinates2",nullptr,2},
                    {GrannyReal32Member,"TextureCoordinates3",nullptr,2},{GrannyEndMember}};
                vector<float> uv(nv*6);
                GrannyCopyMeshVertices(mesh,coordinates,uv.data());
                stream(part+".uv",uv.data(),uv.size());
            }
            GrannyCopyMeshIndices(mesh,4,indices.data());
            stream(part+".vertices",vertices.data(),vertices.size());stream(part+".indices",indices.data(),indices.size());
            meta<<"mesh "<<part<<" "<<quoted(mesh->Name)<<" "<<nv<<" "<<ni<<" "<<hasEffects<<"\n";
            meta<<"joints";for(int k=0;k<mesh->BoneBindingCount;k++) {
                int bone=0;GrannyFindBoneByName(sk,mesh->BoneBindings[k].BoneName,&bone);meta<<" "<<bone;
            }meta<<"\n";
            for(int k=0;k<mesh->PrimaryTopology->GroupCount;k++) {
                auto g=mesh->PrimaryTopology->Groups[k];auto mat=mesh->MaterialBindings[g.MaterialIndex].Material;
                MaterialInfo material;material.Read(*mat);
                meta<<"group "<<g.TriFirst*3<<" "<<g.TriCount*3<<" "<<quoted(mat->Name)<<" "<<quoted(material.shaderSet());
                for(const auto& set : material.parameterSets()) {
                    if(!set.active) continue;
                    for(const auto& param : set.parameters) {
                        if(param.type != 6 || param.storeIndex < 0 ||
                           static_cast<size_t>(param.storeIndex) >= set.dataT.size()) continue;
                        meta<<" "<<quoted(param.name)<<" "<<quoted(set.dataT[param.storeIndex]);
                    }
                }
                meta<<"\n";
                if(material.shaderSet().starts_with("Leader_VFX_")) {
                    float constants[20]{};
                    const auto bytes=material.CopyConstantSetData(material.shaderSet()+"_Parameters",
                        std::as_writable_bytes(std::span(constants)));
                    meta<<"effect";
                    for(size_t c=0;c<bytes/sizeof(float);c++) meta<<" "<<constants[c];
                    meta<<"\n";
                }
            }
        }
    }
}
int main(int argc, char** argv) {
    if(argc < 4 || (argc-1)%3 != 0) return 1;
    for(auto& e:fs::directory_iterator("."))if(e.path().extension()==".gsd"){
        auto f=readFile(e.path().c_str());auto db=GrannyGetStringDatabase(f);
        if(db)for(int i=0;i<db->StringCount;i++)if(auto s=db->Strings[i])palette[GrannyHashStringIdentifier(s)]=s;
        GrannyFreeFile(f);
    }
    meta.open("scene.txt");meta<<setprecision(9);
    for(int i=1;i<argc;i+=3) exportModel(argv[i],argv[i+1],argv[i+2]);
}
